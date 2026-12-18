const crypto = require('crypto');
const dayjs = require('dayjs');
const Booking = require('../models/Booking');
const Payment = require('../models/Payment');
const SeatReservation = require('../models/SeatReservation');
const Show = require('../models/Show');
const Notification = require('../models/Notification');
const { AppError, asyncHandler } = require('../middleware/errorHandler');
const { calculateBookingPricing, getGlobalSettings } = require('../utils/pricing');
const {
  releaseExpiredReservations,
  releaseBookedSeats,
  releaseReservation,
} = require('../services/seatService');
const { generateTicketPDFBuffer, generateQRDataUrl } = require('../services/pdfService');
const { sendCancellationEmail } = require('../services/emailService');

const generateBookingId = () => {
  const datePart = dayjs().format('YYMMDD');
  const rand = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `IMV-${datePart}-${rand}`;
};

const createBooking = asyncHandler(async (req, res) => {
  const { reservationId, couponCode = '' } = req.body;

  await releaseExpiredReservations();

  const reservation = await SeatReservation.findById(reservationId);
  if (!reservation) {
    throw new AppError('Seat reservation not found', 404);
  }
  if (String(reservation.user) !== String(req.user._id)) {
    throw new AppError('Not authorized for this reservation', 403);
  }
  if (reservation.reservationStatus !== 'active' || new Date(reservation.expiresAt) <= new Date()) {
    throw new AppError('Your seat reservation has expired. Please select seats again.', 410);
  }

  // Idempotent return if a pending booking already exists for this active reservation
  const existingPending = await Booking.findOne({
    reservation: reservation._id,
    user: req.user._id,
    bookingStatus: 'pending',
    paymentStatus: 'pending',
  });

  const show = await Show.findById(reservation.show)
    .populate('movie')
    .populate('theatre')
    .populate('screen');

  if (!show || show.status !== 'scheduled') {
    throw new AppError('Show is no longer available', 400);
  }

  const pricing = await calculateBookingPricing({
    show,
    screen: show.screen,
    seatNumbers: reservation.seats,
    couponCode,
  });

  if (existingPending) {
    existingPending.ticketAmount = pricing.ticketAmount;
    existingPending.convenienceFee = pricing.convenienceFee;
    existingPending.tax = pricing.tax;
    existingPending.discount = pricing.discount;
    existingPending.couponCode = pricing.appliedCoupon ? pricing.appliedCoupon.code : '';
    existingPending.totalAmount = pricing.totalAmount;
    existingPending.seats = pricing.seatDetails;
    await existingPending.save();

    return res.status(200).json({
      success: true,
      booking: existingPending,
    });
  }

  const booking = await Booking.create({
    bookingId: generateBookingId(),
    user: req.user._id,
    movie: show.movie._id,
    theatre: show.theatre._id,
    screen: show.screen._id,
    show: show._id,
    reservation: reservation._id,
    seats: pricing.seatDetails,
    ticketAmount: pricing.ticketAmount,
    convenienceFee: pricing.convenienceFee,
    tax: pricing.tax,
    discount: pricing.discount,
    couponCode: pricing.appliedCoupon ? pricing.appliedCoupon.code : '',
    totalAmount: pricing.totalAmount,
    paymentStatus: 'pending',
    bookingStatus: 'pending',
  });

  res.status(201).json({
    success: true,
    message: 'Pending booking created. Proceed to payment.',
    booking,
  });
});

const getMyBookings = asyncHandler(async (req, res) => {
  const { status, page = 1, limit = 15 } = req.query;
  const filter = { user: req.user._id };
  if (status && status !== 'all') {
    filter.bookingStatus = status;
  }

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(50, Math.max(1, parseInt(limit, 10) || 15));

  const [bookings, total] = await Promise.all([
    Booking.find(filter)
      .populate('movie', 'title slug poster duration certification language')
      .populate('theatre', 'name address city')
      .populate('screen', 'name')
      .populate('show', 'showDate startTime endTime showDateTime format language')
      .sort({ createdAt: -1 })
      .skip((pageNum - 1) * limitNum)
      .limit(limitNum),
    Booking.countDocuments(filter),
  ]);

  res.json({
    success: true,
    bookings,
    pagination: {
      page: pageNum,
      limit: limitNum,
      total,
      pages: Math.ceil(total / limitNum),
    },
  });
});

const getBookingById = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const query = id.startsWith('IMV-') ? { bookingId: id } : { _id: id };

  const booking = await Booking.findOne(query)
    .populate('user', 'name email phone')
    .populate('movie', 'title slug poster backdrop duration certification language')
    .populate('theatre', 'name address city contactNumber')
    .populate('screen', 'name')
    .populate('show', 'showDate startTime endTime showDateTime format language');

  if (!booking) {
    throw new AppError('Booking not found', 404);
  }

  if (String(booking.user._id) !== String(req.user._id) && req.user.role !== 'admin') {
    throw new AppError('Not authorized to view this booking', 403);
  }

  const payment = await Payment.findOne({ booking: booking._id }).sort({ createdAt: -1 });
  const qrDataUrl = booking.qrVerificationToken
    ? await generateQRDataUrl(booking.qrVerificationToken)
    : null;

  const settings = await getGlobalSettings();

  res.json({
    success: true,
    booking,
    payment,
    qrDataUrl,
    cancellationPolicy: settings.cancellationPolicy,
  });
});

const downloadTicketPdf = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const query = id.startsWith('IMV-') ? { bookingId: id } : { _id: id };

  const booking = await Booking.findOne(query)
    .populate('user', 'name email phone')
    .populate('movie', 'title duration certification language')
    .populate('theatre', 'name address city')
    .populate('screen', 'name')
    .populate('show', 'showDate startTime endTime format language');

  if (!booking) {
    throw new AppError('Booking not found', 404);
  }

  if (String(booking.user._id) !== String(req.user._id) && req.user.role !== 'admin') {
    throw new AppError('Not authorized to download this ticket', 403);
  }

  if (booking.bookingStatus !== 'confirmed' || booking.paymentStatus !== 'paid') {
    throw new AppError('PDF tickets are only available for confirmed paid bookings', 400);
  }

  const payment = await Payment.findOne({ booking: booking._id, paymentStatus: 'captured' });
  const pdfBuffer = await generateTicketPDFBuffer({ booking, payment });

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="IMovies-Ticket-${booking.bookingId}.pdf"`
  );
  res.send(pdfBuffer);
});

const cancelBooking = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { reason = 'Cancelled by user' } = req.body || {};

  const booking = await Booking.findById(id)
    .populate('user', 'name email')
    .populate('movie', 'title')
    .populate('show');

  if (!booking) {
    throw new AppError('Booking not found', 404);
  }

  if (String(booking.user._id) !== String(req.user._id) && req.user.role !== 'admin') {
    throw new AppError('Not authorized to cancel this booking', 403);
  }

  if (booking.checkedInAt) {
    throw new AppError('Checked-in tickets cannot be cancelled', 400);
  }

  if (booking.bookingStatus === 'cancelled') {
    throw new AppError('Booking is already cancelled', 400);
  }

  if (booking.bookingStatus === 'pending') {
    booking.bookingStatus = 'cancelled';
    booking.cancelledAt = new Date();
    booking.cancellationReason = reason;
    await booking.save();
    if (booking.reservation) {
      await releaseReservation({
        reservationId: booking.reservation,
        userId: booking.user._id,
        isAdmin: true,
      }).catch(() => {});
    }
    return res.json({
      success: true,
      message: 'Pending booking cancelled and seats released',
      booking,
    });
  }

  const settings = await getGlobalSettings();
  const policy = settings.cancellationPolicy;
  if (!policy.allowCancellation && req.user.role !== 'admin') {
    throw new AppError('Booking cancellation is currently disabled by policy', 400);
  }

  const hoursUntilShow = (new Date(booking.show.showDateTime) - new Date()) / (1000 * 60 * 60);
  if (hoursUntilShow < policy.cutoffHoursBeforeShow && req.user.role !== 'admin') {
    throw new AppError(
      `Cancellations are only permitted at least ${policy.cutoffHoursBeforeShow} hours before showtime`,
      400
    );
  }

  // Calculate refund % based on highest matching tier
  let refundPercent = 0;
  const sortedTiers = [...(policy.tiers || [])].sort(
    (a, b) => b.hoursBeforeShow - a.hoursBeforeShow
  );
  for (const tier of sortedTiers) {
    if (hoursUntilShow >= tier.hoursBeforeShow) {
      refundPercent = tier.refundPercent;
      break;
    }
  }
  if (req.user.role === 'admin' && refundPercent === 0) {
    refundPercent = 100;
  }

  const refundAmount = Math.round((booking.totalAmount * refundPercent) / 100);
  const payment = await Payment.findOne({ booking: booking._id, paymentStatus: 'captured' });

  booking.bookingStatus = 'cancelled';
  booking.cancelledAt = new Date();
  booking.cancellationReason = reason;
  booking.refundAmount = refundAmount;
  booking.paymentStatus =
    refundAmount >= booking.totalAmount
      ? 'refunded'
      : refundAmount > 0
      ? 'partially_refunded'
      : booking.paymentStatus;
  await booking.save();

  if (payment) {
    payment.refundAmount = refundAmount;
    payment.refundId = refundAmount > 0 ? `UPI-REF-${booking.bookingId}` : '';
    payment.refundStatus = refundAmount > 0 ? 'initiated' : 'none';
    if (refundAmount >= booking.totalAmount) {
      payment.paymentStatus = 'refunded';
    }
    await payment.save();
  }

  // Release seats on the show only after cancellation is confirmed
  await releaseBookedSeats({
    showId: booking.show._id,
    seatNumbers: booking.seats.map((s) => s.seatNumber),
  });

  await Notification.create({
    user: booking.user._id,
    title: 'Booking Cancelled',
    message: `Booking ${booking.bookingId} cancelled. Eligible refund: ₹${refundAmount}.`,
    type: 'cancellation',
  });

  sendCancellationEmail({
    user: booking.user,
    booking,
    refundAmount,
  }).catch(() => {});

  res.json({
    success: true,
    message: `Booking cancelled. Refund of ₹${refundAmount} (${refundPercent}%) initiated.`,
    booking,
    refundAmount,
    refundPercent,
    refundStatus: payment?.refundStatus || 'none',
  });
});

module.exports = {
  createBooking,
  getMyBookings,
  getBookingById,
  downloadTicketPdf,
  cancelBooking,
};
