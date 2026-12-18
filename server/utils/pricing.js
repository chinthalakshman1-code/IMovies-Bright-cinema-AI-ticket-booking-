const Settings = require('../models/Settings');
const Coupon = require('../models/Coupon');

const getGlobalSettings = async () => {
  let settings = await Settings.findOne({ key: 'global' });
  if (!settings) {
    settings = await Settings.create({ key: 'global' });
  }
  return settings;
};

const evaluateCoupon = async (couponCode, ticketAmount) => {
  if (!couponCode || !couponCode.trim()) {
    return { valid: false, discount: 0, coupon: null, reason: '' };
  }

  const normalizedCode = couponCode.trim().toUpperCase();
  const coupon = await Coupon.findOne({ code: normalizedCode });
  if (!coupon) {
    return { valid: false, discount: 0, coupon: null, reason: 'Invalid coupon code' };
  }
  if (!coupon.isActive) {
    return { valid: false, discount: 0, coupon: null, reason: 'This coupon is currently inactive' };
  }

  const now = new Date();
  if (now < new Date(coupon.startDate)) {
    return { valid: false, discount: 0, coupon: null, reason: 'This coupon is not active yet' };
  }
  if (now > new Date(coupon.expiryDate)) {
    return { valid: false, discount: 0, coupon: null, reason: 'This coupon has expired' };
  }
  if (coupon.usedCount >= coupon.usageLimit) {
    return { valid: false, discount: 0, coupon: null, reason: 'Coupon usage limit reached' };
  }
  if (ticketAmount < coupon.minimumAmount) {
    return {
      valid: false,
      discount: 0,
      coupon: null,
      reason: `Minimum ticket amount of ₹${coupon.minimumAmount} required`,
    };
  }

  let discount = 0;
  if (coupon.discountType === 'percentage') {
    discount = Math.round((ticketAmount * coupon.discountValue) / 100);
    if (coupon.maxDiscount > 0) {
      discount = Math.min(discount, coupon.maxDiscount);
    }
  } else {
    discount = coupon.discountValue;
  }
  discount = Math.min(discount, ticketAmount);

  return { valid: true, discount, coupon, reason: '' };
};

const calculateBookingPricing = async ({ show, screen, seatNumbers, couponCode = '' }) => {
  const seatMap = new Map();
  for (const rowConfig of screen.seatLayout.rowConfigs) {
    for (const seat of rowConfig.seats) {
      seatMap.set(seat.seatNumber, seat);
    }
  }

  const seatDetails = [];
  let ticketAmount = 0;

  for (const seatNum of seatNumbers) {
    const seatMeta = seatMap.get(seatNum);
    if (!seatMeta || seatMeta.isBlocked) {
      throw Object.assign(new Error(`Seat ${seatNum} is invalid or unavailable`), {
        statusCode: 400,
      });
    }
    const price = Number(show.seatPricing[seatMeta.category]);
    if (!price || price <= 0) {
      throw Object.assign(new Error(`Pricing not configured for category ${seatMeta.category}`), {
        statusCode: 500,
      });
    }
    seatDetails.push({
      seatNumber: seatMeta.seatNumber,
      category: seatMeta.category,
      price,
    });
    ticketAmount += price;
  }

  const settings = await getGlobalSettings();
  const convenienceFee = Math.round((ticketAmount * settings.convenienceFeePercent) / 100);
  const tax = Math.round((convenienceFee * settings.taxPercent) / 100);

  let discount = 0;
  let appliedCoupon = null;
  if (couponCode && couponCode.trim()) {
    const evalResult = await evaluateCoupon(couponCode, ticketAmount);
    if (!evalResult.valid) {
      throw Object.assign(new Error(evalResult.reason || 'Invalid coupon'), { statusCode: 400 });
    }
    discount = evalResult.discount;
    appliedCoupon = evalResult.coupon;
  }

  const totalAmount = Math.max(0, ticketAmount + convenienceFee + tax - discount);

  return {
    seatDetails,
    ticketAmount,
    convenienceFee,
    tax,
    discount,
    totalAmount,
    appliedCoupon,
    settings,
  };
};

module.exports = {
  getGlobalSettings,
  evaluateCoupon,
  calculateBookingPricing,
};
