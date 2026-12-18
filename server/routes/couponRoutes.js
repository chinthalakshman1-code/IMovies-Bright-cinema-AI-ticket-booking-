const express = require('express');
const router = express.Router();
const {
  validateCoupon,
  getCoupons,
  createCoupon,
  updateCoupon,
  deleteCoupon,
} = require('../controllers/couponController');
const { protect, optionalAuth, authorize } = require('../middleware/auth');
const { validateBody } = require('../middleware/validate');
const { validateCouponSchema } = require('../utils/validators');

router.post('/validate', protect, validateBody(validateCouponSchema), validateCoupon);
router.get('/', optionalAuth, getCoupons);
router.post('/', protect, authorize('admin'), createCoupon);
router.put('/:id', protect, authorize('admin'), updateCoupon);
router.delete('/:id', protect, authorize('admin'), deleteCoupon);

module.exports = router;
