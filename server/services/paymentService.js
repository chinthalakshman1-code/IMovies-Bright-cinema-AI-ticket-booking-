const crypto = require('crypto');
const env = require('../config/env');
const { getRazorpayInstance, isRazorpayConfigured } = require('../config/razorpay');
const { AppError } = require('../middleware/errorHandler');

const createRazorpayOrder = async ({ amountInINR, receipt, notes = {} }) => {
  if (!isRazorpayConfigured) {
    throw new AppError(
      'Razorpay credentials are not configured. Add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in server/.env to enable online payments.',
      503
    );
  }
  const instance = getRazorpayInstance();
  const amountPaise = Math.round(Number(amountInINR) * 100);
  if (amountPaise < 100) {
    throw new AppError('Minimum payable amount is ₹1.00', 400);
  }

  return instance.orders.create({
    amount: amountPaise,
    currency: 'INR',
    receipt,
    notes,
  });
};

const verifyRazorpayPaymentSignature = ({ orderId, paymentId, signature }) => {
  const secret = process.env.RAZORPAY_KEY_SECRET || env.razorpayKeySecret;
  if (!secret) {
    throw new AppError('Razorpay secret key is not configured on the server', 503);
  }
  if (!orderId || !paymentId || !signature) {
    return false;
  }

  const generatedSignature = crypto
    .createHmac('sha256', secret)
    .update(`${orderId}|${paymentId}`)
    .digest('hex');

  const a = Buffer.from(generatedSignature, 'utf8');
  const b = Buffer.from(String(signature), 'utf8');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
};

const verifyRazorpayWebhookSignature = (rawBodyBuffer, signatureHeader) => {
  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET || env.razorpayWebhookSecret;
  if (!webhookSecret) {
    throw new AppError('Razorpay webhook secret is not configured on the server', 503);
  }
  if (!signatureHeader || !rawBodyBuffer) {
    return false;
  }

  const expectedSignature = crypto
    .createHmac('sha256', webhookSecret)
    .update(rawBodyBuffer)
    .digest('hex');

  const a = Buffer.from(expectedSignature, 'utf8');
  const b = Buffer.from(String(signatureHeader), 'utf8');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
};

const initiateRazorpayRefund = async ({ razorpayPaymentId, amountInINR, notes = {} }) => {
  if (!isRazorpayConfigured || !razorpayPaymentId) {
    return {
      processed: false,
      refundId: '',
      status: 'none',
      reason: !isRazorpayConfigured ? 'Razorpay not configured' : 'Missing payment ID',
    };
  }
  const instance = getRazorpayInstance();
  const amountPaise = Math.round(Number(amountInINR) * 100);
  const refund = await instance.payments.refund(razorpayPaymentId, {
    amount: amountPaise,
    notes,
  });
  return {
    processed: true,
    refundId: refund.id,
    status: refund.status || 'processed',
  };
};

module.exports = {
  createRazorpayOrder,
  verifyRazorpayPaymentSignature,
  verifyRazorpayWebhookSignature,
  initiateRazorpayRefund,
};
