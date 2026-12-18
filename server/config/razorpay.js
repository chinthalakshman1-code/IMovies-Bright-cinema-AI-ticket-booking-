const Razorpay = require('razorpay');
const env = require('./env');

const isRazorpayConfigured = Boolean(env.razorpayKeyId && env.razorpayKeySecret);

let razorpayInstance = null;

const getRazorpayInstance = () => {
  if (!isRazorpayConfigured) {
    return null;
  }
  if (!razorpayInstance) {
    razorpayInstance = new Razorpay({
      key_id: env.razorpayKeyId,
      key_secret: env.razorpayKeySecret,
    });
  }
  return razorpayInstance;
};

module.exports = { getRazorpayInstance, isRazorpayConfigured };
