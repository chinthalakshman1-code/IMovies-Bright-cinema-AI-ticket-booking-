const express = require('express');
const os = require('os');
const QRCode = require('qrcode');
const cors = require('cors');
const helmet = require('helmet');
const compression = require('compression');
const cookieParser = require('cookie-parser');
const morgan = require('morgan');
const mongoose = require('mongoose');
const env = require('./config/env');
const { apiLimiter } = require('./middleware/rateLimiter');
const { sanitizeRequest } = require('./middleware/validate');
const { notFound, errorHandler } = require('./middleware/errorHandler');
const {
  readActiveTunnelUrl,
  ensurePublicTunnel,
  isLocalDevEnvironment,
} = require('./services/tunnelService');

const authRoutes = require('./routes/authRoutes');
const movieRoutes = require('./routes/movieRoutes');
const theatreRoutes = require('./routes/theatreRoutes');
const showRoutes = require('./routes/showRoutes');
const reservationRoutes = require('./routes/reservationRoutes');
const bookingRoutes = require('./routes/bookingRoutes');
const paymentRoutes = require('./routes/paymentRoutes');
const couponRoutes = require('./routes/couponRoutes');
const adminRoutes = require('./routes/adminRoutes');
const notificationRoutes = require('./routes/notificationRoutes');
const uploadRoutes = require('./routes/uploadRoutes');

const app = express();

app.set('trust proxy', 1);

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);

const normalizeOrigin = (url = '') => url.trim().replace(/\/+$/, '');
const allowedOrigins = env.clientUrl.split(',').map(normalizeOrigin).filter(Boolean);

const isOriginAllowed = (origin) => {
  if (!origin || env.nodeEnv === 'development') return true;
  const normalized = normalizeOrigin(origin);
  if (allowedOrigins.includes(normalized)) return true;

  return allowedOrigins.some((pattern) => {
    if (pattern === '*') return true;
    if (!pattern.includes('*')) return false;
    const escaped = pattern.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*');
    return new RegExp(`^${escaped}$`, 'i').test(normalized);
  });
};

app.use(
  cors({
    origin: (origin, callback) => {
      if (isOriginAllowed(origin)) {
        return callback(null, true);
      }
      return callback(new Error('CORS origin not allowed'));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Refresh-Token'],
    exposedHeaders: ['Content-Disposition'],
  })
);

app.use(compression());
if (env.nodeEnv === 'development') {
  app.use(morgan('dev'));
}

app.use(
  express.json({
    limit: '1mb',
    verify: (req, res, buf) => {
      req.rawBody = buf;
    },
  })
);
app.use(express.urlencoded({ extended: true, limit: '1mb' }));
app.use(cookieParser());
app.use(sanitizeRequest);
app.use('/api', apiLimiter);

// Root Service Info (useful when opening Render URL directly)
app.get('/', (req, res) => {
  res.json({
    success: true,
    service: 'IMovies-Bright cinema&AI ticket API',
    status: 'ok',
    health: '/api/health',
  });
});

// Health Check
app.get('/api/health', (req, res) => {
  const dbState = mongoose.connection.readyState;
  const dbStatus = dbState === 1 ? 'connected' : dbState === 2 ? 'connecting' : 'disconnected';
  res.json({
    success: true,
    service: 'IMovies API',
    status: 'ok',
    database: dbStatus,
    timestamp: new Date().toISOString(),
  });
});

const isValidHttpUrl = (value) => {
  if (!value || typeof value !== 'string') return false;
  try {
    const parsed = new URL(value.trim());
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
};

const isLocalOrPrivateUrl = (value) => {
  if (!isValidHttpUrl(value)) return true;
  try {
    const { hostname } = new URL(value.trim());
    const h = hostname.toLowerCase();
    if (
      h === 'localhost' ||
      h === '127.0.0.1' ||
      h === '::1' ||
      h.endsWith('.local') ||
      /^10\./.test(h) ||
      /^192\.168\./.test(h) ||
      /^169\.254\./.test(h) ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(h)
    ) {
      return true;
    }
    return false;
  } catch {
    return true;
  }
};

const buildNetworkInfoPayload = async (req) => {
  const interfaces = os.networkInterfaces();
  const addresses = [];
  for (const [name, list] of Object.entries(interfaces)) {
    for (const iface of list || []) {
      if (iface.family === 'IPv4' && !iface.internal) {
        addresses.push({ interface: name, address: iface.address });
      }
    }
  }
  const preferred =
    addresses.find((a) => /wi-?fi|wlan|ethernet/i.test(a.interface)) || addresses[0] || null;
  const clientPort = 5173;
  const primaryProdUrl =
    allowedOrigins.find((o) => !o.includes('*') && !isLocalOrPrivateUrl(o)) || '';
  const lanUrl = preferred
    ? `http://${preferred.address}:${clientPort}`
    : allowedOrigins.find((o) => !o.includes('*')) || 'http://localhost:5173';

  const requestedOrigin = normalizeOrigin(String(req.query.clientOrigin || req.body?.clientOrigin || ''));
  const headerOrigin = normalizeOrigin(String(req.get('origin') || ''));
  const forwardedHost = String(req.get('x-forwarded-host') || '').split(',')[0].trim();
  const forwardedProto = String(req.get('x-forwarded-proto') || 'https').split(',')[0].trim();
  const forwardedOrigin = forwardedHost ? `${forwardedProto}://${forwardedHost}` : '';

  const browserPublicOrigin = [requestedOrigin, headerOrigin, forwardedOrigin].find(
    (candidate) => isValidHttpUrl(candidate) && !isLocalOrPrivateUrl(candidate)
  );

  const activeTunnelUrl = readActiveTunnelUrl();
  const publicUrl =
    browserPublicOrigin ||
    (isValidHttpUrl(env.publicUrl) && !isLocalOrPrivateUrl(env.publicUrl) ? env.publicUrl : '') ||
    activeTunnelUrl ||
    primaryProdUrl ||
    '';

  const mobileUrl = publicUrl || lanUrl;
  const isPublicAccess = Boolean(publicUrl);

  const customTarget = String(req.query.target || req.body?.target || '').trim();
  const qrTarget =
    customTarget && customTarget.length <= 500 && isValidHttpUrl(customTarget)
      ? customTarget
      : mobileUrl;

  const qrDataUrl = await QRCode.toDataURL(qrTarget, {
    width: 260,
    margin: 2,
    color: { dark: '#0F172A', light: '#FFFFFF' },
  });

  return {
    success: true,
    lanIp: preferred?.address || null,
    lanUrl,
    publicUrl: publicUrl || null,
    tunnelActive: Boolean(activeTunnelUrl),
    localTunnelSupported: isLocalDevEnvironment(),
    accessScope: isPublicAccess ? 'public' : 'lan',
    isPublicAccess,
    addresses,
    mobileUrl,
    qrTarget,
    qrDataUrl,
  };
};

// Mobile, LAN & Any-Network Public Share Discovery
app.get('/api/network-info', async (req, res) => {
  res.json(await buildNetworkInfoPayload(req));
});

// Start or Rotate Any-Network Public Tunnel on Demand (Local Dev)
app.post('/api/network-info/start-tunnel', async (req, res) => {
  if (!isLocalDevEnvironment()) {
    return res.json(await buildNetworkInfoPayload(req));
  }
  try {
    await ensurePublicTunnel({
      forceNew: Boolean(req.body?.forceNew),
      waitForUrlMs: 22000,
    });
    const payload = await buildNetworkInfoPayload(req);
    return res.json(payload);
  } catch (err) {
    const payload = await buildNetworkInfoPayload(req);
    return res.status(503).json({
      ...payload,
      success: false,
      message: err.message || 'Unable to open public tunnel right now',
    });
  }
});

// Mount API routes
app.use('/api/auth', authRoutes);
app.use('/api/movies', movieRoutes);
app.use('/api/theatres', theatreRoutes);
app.use('/api/shows', showRoutes);
app.use('/api/reservations', reservationRoutes);
app.use('/api/bookings', bookingRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/coupons', couponRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/uploads', uploadRoutes);

app.use(notFound);
app.use(errorHandler);

module.exports = app;
