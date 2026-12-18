const app = require('./app');
const env = require('./config/env');
const connectDB = require('./config/db');
const { releaseExpiredReservations } = require('./services/seatService');

let reservationCleanupInterval = null;

const startServer = async () => {
  await connectDB();

  // Periodically release any expired seat locks every 60s
  reservationCleanupInterval = setInterval(() => {
    releaseExpiredReservations().catch((err) => {
      console.error('Reservation cleanup error:', err.message);
    });
  }, 60 * 1000);

  const os = require('os');
  const lanIps = Object.values(os.networkInterfaces())
    .flat()
    .filter((iface) => iface.family === 'IPv4' && !iface.internal)
    .map((iface) => iface.address);

  const server = app.listen(env.port, '0.0.0.0', () => {
    console.log(`IMovies API running on http://localhost:${env.port} (${env.nodeEnv})`);
    if (lanIps.length > 0) {
      console.log(`Mobile LAN Access: http://${lanIps[0]}:5173`);
    }
  });

  const shutdown = (signal) => {
    console.log(`${signal} received. Shutting down gracefully...`);
    if (reservationCleanupInterval) clearInterval(reservationCleanupInterval);
    server.close(() => {
      process.exit(0);
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
};

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
