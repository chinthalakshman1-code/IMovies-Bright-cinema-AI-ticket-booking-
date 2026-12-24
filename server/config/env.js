const dotenv = require('dotenv');
const path = require('path');

dotenv.config({ path: path.resolve(__dirname, '../.env') });

const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.PORT, 10) || 5000,
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  publicUrl: (process.env.PUBLIC_URL || '').trim().replace(/\/+$/, ''),
  mongoUri: process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/imovies',
  autoSeedOnEmpty: process.env.AUTO_SEED_ON_EMPTY !== 'false',
  jwtSecret: process.env.JWT_SECRET || 'dev_imovies_jwt_secret_change_in_production',
  jwtRefreshSecret: process.env.JWT_REFRESH_SECRET || 'dev_imovies_refresh_secret_change_in_production',
  jwtExpire: process.env.JWT_EXPIRE || '1d',
  jwtRefreshExpire: process.env.JWT_REFRESH_EXPIRE || '7d',
  qrSigningSecret: process.env.QR_SIGNING_SECRET || 'dev_imovies_qr_secret_change_in_production',
  razorpayKeyId: process.env.RAZORPAY_KEY_ID || '',
  razorpayKeySecret: process.env.RAZORPAY_KEY_SECRET || '',
  razorpayWebhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET || '',
  cloudinaryCloudName: process.env.CLOUDINARY_CLOUD_NAME || '',
  cloudinaryApiKey: process.env.CLOUDINARY_API_KEY || '',
  cloudinaryApiSecret: process.env.CLOUDINARY_API_SECRET || '',
  emailHost: process.env.EMAIL_HOST || '',
  emailPort: parseInt(process.env.EMAIL_PORT, 10) || 587,
  emailUser: process.env.EMAIL_USER || '',
  emailPass: process.env.EMAIL_PASS || '',
  emailFrom: process.env.EMAIL_FROM || 'IMovies <noreply@imovies.app>',
};

module.exports = env;
