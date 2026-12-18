const express = require('express');
const router = express.Router();
const {
  createQrSession,
  submitQrPayment,
  cancelQrPayment,
  getPaymentById,
  getMyTransactions,
} = require('../controllers/paymentController');
const { protect } = require('../middleware/auth');
const { paymentLimiter } = require('../middleware/rateLimiter');
const { validateBody } = require('../middleware/validate');
const { createOrderSchema, submitQrPaymentSchema } = require('../utils/validators');

router.post('/create-qr', protect, paymentLimiter, validateBody(createOrderSchema), createQrSession);
router.post('/submit-utr', protect, paymentLimiter, validateBody(submitQrPaymentSchema), submitQrPayment);
router.post('/cancel-qr', protect, cancelQrPayment);
router.get('/my-transactions', protect, getMyTransactions);
router.get('/:id', protect, getPaymentById);

module.exports = router;
