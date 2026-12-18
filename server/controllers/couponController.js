const Coupon = require('../models/Coupon');
const { AppError, asyncHandler } = require('../middleware/errorHandler');
const { evaluateCoupon } = require('../utils/pricing');

const validateCoupon = asyncHandler(async (req, res) => {
  const { code, ticketAmount } = req.body;
  const result = await evaluateCoupon(code, Number(ticketAmount || 0));

  if (!result.valid) {
    throw new AppError(result.reason || 'Invalid coupon', 400);
  }

  res.json({
    success: true,
    message: `Coupon ${result.coupon.code} applied! You save ₹${result.discount}`,
    coupon: {
      code: result.coupon.code,
      discountType: result.coupon.discountType,
      discountValue: result.coupon.discountValue,
      discount: result.discount,
    },
  });
});

const getCoupons = asyncHandler(async (req, res) => {
  const filter = {};
  if (!req.user || req.user.role !== 'admin') {
    const now = new Date();
    filter.isActive = true;
    filter.startDate = { $lte: now };
    filter.expiryDate = { $gte: now };
  }
  const coupons = await Coupon.find(filter).sort({ createdAt: -1 });
  res.json({ success: true, coupons });
});

const createCoupon = asyncHandler(async (req, res) => {
  const coupon = await Coupon.create({
    ...req.body,
    code: req.body.code.trim().toUpperCase(),
  });
  res.status(201).json({ success: true, message: 'Coupon created', coupon });
});

const updateCoupon = asyncHandler(async (req, res) => {
  const updates = { ...req.body };
  if (updates.code) updates.code = updates.code.trim().toUpperCase();
  const coupon = await Coupon.findByIdAndUpdate(req.params.id, updates, {
    new: true,
    runValidators: true,
  });
  if (!coupon) throw new AppError('Coupon not found', 404);
  res.json({ success: true, message: 'Coupon updated', coupon });
});

const deleteCoupon = asyncHandler(async (req, res) => {
  const coupon = await Coupon.findByIdAndDelete(req.params.id);
  if (!coupon) throw new AppError('Coupon not found', 404);
  res.json({ success: true, message: 'Coupon deleted' });
});

module.exports = {
  validateCoupon,
  getCoupons,
  createCoupon,
  updateCoupon,
  deleteCoupon,
};
