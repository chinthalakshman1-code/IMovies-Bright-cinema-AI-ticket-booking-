const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const env = require('../config/env');

const isProd = env.nodeEnv === 'production';

const signAccessToken = (userId, role) =>
  jwt.sign({ id: userId, role }, env.jwtSecret, { expiresIn: env.jwtExpire });

const signRefreshToken = (userId, role) =>
  jwt.sign({ id: userId, role }, env.jwtRefreshSecret, { expiresIn: env.jwtRefreshExpire });

const hashToken = (token) => crypto.createHash('sha256').update(token).digest('hex');

const setAuthCookies = (res, accessToken, refreshToken, rememberMe = false) => {
  const accessMaxAge = rememberMe ? 7 * 24 * 60 * 60 * 1000 : 24 * 60 * 60 * 1000;
  const refreshMaxAge = rememberMe ? 30 * 24 * 60 * 60 * 1000 : 7 * 24 * 60 * 60 * 1000;

  const baseCookieOptions = {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? 'none' : 'lax',
    path: '/',
  };

  res.cookie('imovies_token', accessToken, {
    ...baseCookieOptions,
    maxAge: accessMaxAge,
  });

  if (refreshToken) {
    res.cookie('imovies_refresh_token', refreshToken, {
      ...baseCookieOptions,
      maxAge: refreshMaxAge,
    });
  }
};

const clearAuthCookies = (res) => {
  const baseCookieOptions = {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? 'none' : 'lax',
    path: '/',
  };
  res.clearCookie('imovies_token', baseCookieOptions);
  res.clearCookie('imovies_refresh_token', baseCookieOptions);
};

const createPasswordResetToken = () => {
  const resetToken = crypto.randomBytes(32).toString('hex');
  const hashedToken = hashToken(resetToken);
  return { resetToken, hashedToken };
};

const createSignedQRToken = (bookingId, showId) => {
  const payload = `${bookingId}.${showId}`;
  const hmac = crypto
    .createHmac('sha256', env.qrSigningSecret)
    .update(payload)
    .digest('hex')
    .slice(0, 24);
  return `IMV.${bookingId}.${hmac}`;
};

const verifySignedQRToken = (token, expectedShowId = null) => {
  if (!token || typeof token !== 'string') return { valid: false };
  const parts = token.trim().split('.');
  if (parts.length !== 3 || parts[0] !== 'IMV') {
    return { valid: false };
  }
  const [, bookingId, providedHmac] = parts;
  if (expectedShowId) {
    const expectedHmac = crypto
      .createHmac('sha256', env.qrSigningSecret)
      .update(`${bookingId}.${expectedShowId}`)
      .digest('hex')
      .slice(0, 24);
    const a = Buffer.from(providedHmac);
    const b = Buffer.from(expectedHmac);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return { valid: false, bookingId };
    }
  }
  return { valid: true, bookingId };
};

module.exports = {
  signAccessToken,
  signRefreshToken,
  hashToken,
  setAuthCookies,
  clearAuthCookies,
  createPasswordResetToken,
  createSignedQRToken,
  verifySignedQRToken,
};
