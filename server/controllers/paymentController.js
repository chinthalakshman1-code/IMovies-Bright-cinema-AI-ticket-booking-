const QRCode = require('qrcode');
const Booking = require('../models/Booking');
const Payment = require('../models/Payment');
const SeatReservation = require('../models/SeatReservation');
const Show = require('../models/Show');
const Coupon = require('../models/Coupon');
const Notification = require('../models/Notification');
const { AppError, asyncHandler } = require('../middleware/errorHandler');
const { getGlobalSettings } = require('../utils/pricing');
const { confirmSeatsForBooking, releaseReservation } = require('../services/seatService');
const { createSignedQRToken } = require('../utils/tokens');
const { generateTicketPDFBuffer } = require('../services/pdfService');
const { sendBookingConfirmationEmail } = require('../services/emailService');

const buildUpiLinks = ({ upiId, merchantName, amount, bookingCode }) => {
  const safeUpi = String(upiId || '').trim();
  const safeName = String(merchantName || 'IMovies')
    .replace(/[^a-zA-Z0-9 .]/g, '')
    .trim() || 'IMovies';
  const safeNote = `IMovies ${String(bookingCode || '').replace(/[^a-zA-Z0-9]/g, '')}`.trim();
  const amt = Number(amount).toFixed(2);

  // Use encodeURIComponent (%20) rather than URLSearchParams (+) for strict PhonePe/GPay/BHIM parsing
  const basicQuery = `pa=${encodeURIComponent(safeUpi)}&pn=${encodeURIComponent(safeName)}&cu=INR`;
  const amountQuery = `pa=${encodeURIComponent(safeUpi)}&pn=${encodeURIComponent(safeName)}&am=${encodeURIComponent(amt)}&cu=INR&tn=${encodeURIComponent(safeNote)}`;

  return {
    upiBasicLink: `upi://pay?${basicQuery}`,
    upiAmountLink: `upi://pay?${amountQuery}`,
    gpayLink: `tez://upi/pay?${basicQuery}`,
    phonepeLink: `phonepe://pay?${basicQuery}`,
    paytmLink: `paytmmp://pay?${basicQuery}`,
  };
};

const finalizeConfirmedBooking = async ({ booking, payment }) => {
  if (booking.bookingStatus === 'confirmed' && booking.paymentStatus === 'paid') {
    return booking;
  }

  await confirmSeatsForBooking({
    showId: booking.show,
    reservationId: booking.reservation,
    seatNumbers: booking.seats.map((s) => s.seatNumber),
  });

  booking.paymentStatus = 'paid';
  booking.bookingStatus = 'confirmed';
  booking.qrVerificationToken =
    booking.qrVerificationToken || createSignedQRToken(booking.bookingId, booking.show);
  await booking.save();

  if (booking.couponCode) {
    await Coupon.updateOne({ code: booking.couponCode }, { $inc: { usedCount: 1 } });
  }

  const populatedBooking = await Booking.findById(booking._id)
    .populate('user', 'name email phone')
    .populate('movie', 'title duration certification language')
    .populate('theatre', 'name address city')
    .populate('screen', 'name')
    .populate('show', 'showDate startTime endTime format language');

  await Notification.create({
    user: booking.user,
    title: 'Ticket Confirmed!',
    message: `Payment verified! Your booking ${booking.bookingId} for ${populatedBooking.movie.title} is confirmed.`,
    type: 'booking',
  });

  try {
    const pdfBuffer = await generateTicketPDFBuffer({ booking: populatedBooking, payment });
    await sendBookingConfirmationEmail({
      user: populatedBooking.user,
      booking: populatedBooking,
      payment,
      pdfBuffer,
    });
  } catch {
    // Email/PDF side-effect errors should not undo confirmed payment
  }

  return populatedBooking;
};

const createQrSession = asyncHandler(async (req, res) => {
  const { bookingId } = req.body;

  const booking = await Booking.findById(bookingId);
  if (!booking) {
    throw new AppError('Booking not found', 404);
  }
  if (String(booking.user) !== String(req.user._id)) {
    throw new AppError('Not authorized to pay for this booking', 403);
  }
  if (booking.bookingStatus === 'confirmed' && booking.paymentStatus === 'paid') {
    throw new AppError('This booking is already paid and confirmed', 400);
  }
  if (booking.bookingStatus === 'cancelled') {
    throw new AppError('Cannot pay for a cancelled booking', 400);
  }

  const settings = await getGlobalSettings();
  const upiId = settings.merchantPayment?.upiId || process.env.MERCHANT_UPI_ID || 'imovies@upi';
  const merchantName =
    settings.merchantPayment?.merchantName || process.env.MERCHANT_NAME || 'IMovies Cinemas';
  const customQrImageUrl = settings.merchantPayment?.customQrImageUrl || '';
  const paymentInstructions =
    settings.merchantPayment?.paymentInstructions ||
    'Scan the My QR code using any UPI app, pay the exact amount, and submit your UTR / Transaction ID.';

  let payment = await Payment.findOne({
    booking: booking._id,
    paymentStatus: { $in: ['created', 'pending_verification'] },
  }).sort({ createdAt: -1 });

  if (!payment) {
    const orderRef = `QR-${booking.bookingId}`;
    payment = await Payment.create({
      booking: booking._id,
      user: req.user._id,
      paymentMethod: 'upi_qr',
      orderRef,
      upiId,
      amount: booking.totalAmount,
      currency: 'INR',
      paymentStatus: 'created',
      method: 'upi_qr',
    });
  } else if (payment.paymentStatus === 'created' && payment.amount !== booking.totalAmount) {
    payment.amount = booking.totalAmount;
    payment.upiId = upiId;
    await payment.save();
  }

  const effectiveUpiId = payment.upiId || upiId;
  const links = buildUpiLinks({
    upiId: effectiveUpiId,
    merchantName,
    amount: booking.totalAmount,
    bookingCode: booking.bookingId,
  });

  const [basicQrDataUrl, amountQrDataUrl] = await Promise.all([
    QRCode.toDataURL(links.upiBasicLink, {
      width: 340,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: { dark: '#0F172A', light: '#FFFFFF' },
    }),
    QRCode.toDataURL(links.upiAmountLink, {
      width: 340,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: { dark: '#0F172A', light: '#FFFFFF' },
    }),
  ]);

  res.status(200).json({
    success: true,
    payment,
    qrSession: {
      orderRef: payment.orderRef,
      amount: booking.totalAmount,
      currency: 'INR',
      upiId: effectiveUpiId,
      isPlaceholderUpi: effectiveUpiId.toLowerCase() === 'imovies@upi',
      merchantName,
      customQrImageUrl,
      generatedQrDataUrl: amountQrDataUrl,
      amountQrDataUrl,
      basicQrDataUrl,
      upiDeepLink: links.upiBasicLink,
      upiAmountLink: links.upiAmountLink,
      gpayLink: links.gpayLink,
      phonepeLink: links.phonepeLink,
      paytmLink: links.paytmLink,
      instructions: paymentInstructions,
    },
  });
});

const submitQrPayment = asyncHandler(async (req, res) => {
  const { bookingId, orderRef, utrNumber, payerUpiId } = req.body;
  const normalizedUtr = utrNumber.trim().toUpperCase();

  const booking = await Booking.findById(bookingId);
  if (!booking) {
    throw new AppError('Booking not found', 404);
  }
  if (String(booking.user) !== String(req.user._id)) {
    throw new AppError('Not authorized to submit payment for this booking', 403);
  }
  if (booking.bookingStatus === 'confirmed' && booking.paymentStatus === 'paid') {
    return res.json({
      success: true,
      message: 'Booking is already confirmed',
      booking,
    });
  }
  if (booking.bookingStatus === 'cancelled') {
    throw new AppError('This booking was cancelled and cannot accept payment', 400);
  }

  const payment = await Payment.findOne({ booking: booking._id, orderRef });
  if (!payment) {
    throw new AppError('Payment session not found. Please reload checkout.', 404);
  }

  const duplicateUtr = await Payment.findOne({
    utrNumber: normalizedUtr,
    _id: { $ne: payment._id },
  });
  if (duplicateUtr) {
    throw new AppError('This UTR / Transaction Reference ID has already been submitted.', 409);
  }

  payment.utrNumber = normalizedUtr;
  payment.payerUpiId = payerUpiId || '';
  payment.paymentStatus = 'pending_verification';
  await payment.save();

  // Protect the user's locked seats for 45 minutes while merchant verifies the UPI transfer
  if (booking.reservation) {
    const extendedExpiry = new Date(Date.now() + 45 * 60 * 1000);
    await SeatReservation.updateOne(
      { _id: booking.reservation, reservationStatus: 'active' },
      { $set: { expiresAt: extendedExpiry } }
    );
    await Show.updateOne(
      { _id: booking.show },
      { $set: { 'lockedSeats.$[elem].expiresAt': extendedExpiry } },
      { arrayFilters: [{ 'elem.reservationId': booking.reservation }] }
    );
  }

  await Notification.create({
    user: req.user._id,
    title: 'UPI Payment Submitted',
    message: `UTR ${normalizedUtr} for booking ${booking.bookingId} is awaiting merchant QR verification.`,
    type: 'payment',
  });

  res.json({
    success: true,
    message: 'Payment reference submitted! Awaiting merchant verification on My QR.',
    payment,
    booking,
  });
});

const cancelQrPayment = asyncHandler(async (req, res) => {
  const { bookingId, reason = 'Payment cancelled by customer' } = req.body;
  const booking = await Booking.findById(bookingId);
  if (!booking || String(booking.user) !== String(req.user._id)) {
    throw new AppError('Booking not found', 404);
  }

  if (booking.bookingStatus === 'confirmed') {
    return res.json({ success: true, message: 'Booking is already confirmed', booking });
  }

  await Payment.updateMany(
    { booking: booking._id, paymentStatus: { $in: ['created', 'pending_verification'] } },
    { $set: { paymentStatus: 'failed', failureReason: reason } }
  );

  booking.paymentStatus = 'failed';
  booking.bookingStatus = 'cancelled';
  booking.cancellationReason = reason;
  await booking.save();

  if (booking.reservation) {
    await releaseReservation({
      reservationId: booking.reservation,
      userId: req.user._id,
      isAdmin: true,
    }).catch(() => {});
  }

  res.json({
    success: true,
    message: 'Payment cancelled and locked seats released',
  });
});

const getPaymentById = asyncHandler(async (req, res) => {
  const payment = await Payment.findById(req.params.id).populate('booking');
  if (!payment) {
    throw new AppError('Payment record not found', 404);
  }
  if (String(payment.user) !== String(req.user._id) && req.user.role !== 'admin') {
    throw new AppError('Not authorized to view this payment', 403);
  }
  res.json({ success: true, payment });
});

const getMyTransactions = asyncHandler(async (req, res) => {
  const payments = await Payment.find({ user: req.user._id })
    .populate({
      path: 'booking',
      select: 'bookingId bookingStatus totalAmount seats movie',
      populate: { path: 'movie', select: 'title' },
    })
    .sort({ createdAt: -1 });
  res.json({ success: true, payments });
});

module.exports = {
  finalizeConfirmedBooking,
  createQrSession,
  submitQrPayment,
  cancelQrPayment,
  getPaymentById,
  getMyTransactions,
};
