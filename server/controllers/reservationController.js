const SeatReservation = require('../models/SeatReservation');
const Show = require('../models/Show');
const { AppError, asyncHandler } = require('../middleware/errorHandler');
const {
  lockSeatsAtomically,
  releaseReservation,
  releaseExpiredReservations,
} = require('../services/seatService');
const { calculateBookingPricing } = require('../utils/pricing');

const createReservation = asyncHandler(async (req, res) => {
  const { showId, seats } = req.body;
  const reservation = await lockSeatsAtomically({
    userId: req.user._id,
    showId,
    seats,
  });

  const show = await Show.findById(showId)
    .populate('movie', 'title poster duration certification language')
    .populate('theatre', 'name address city')
    .populate('screen');

  const pricing = await calculateBookingPricing({
    show,
    screen: show.screen,
    seatNumbers: reservation.seats,
  });

  res.status(201).json({
    success: true,
    message: 'Seats temporarily locked',
    reservation: {
      _id: reservation._id,
      show: showId,
      seats: reservation.seats,
      expiresAt: reservation.expiresAt,
      reservationStatus: reservation.reservationStatus,
    },
    pricing: {
      seatDetails: pricing.seatDetails,
      ticketAmount: pricing.ticketAmount,
      convenienceFee: pricing.convenienceFee,
      tax: pricing.tax,
      discount: pricing.discount,
      totalAmount: pricing.totalAmount,
    },
  });
});

const getReservationById = asyncHandler(async (req, res) => {
  await releaseExpiredReservations();
  const reservation = await SeatReservation.findById(req.params.id).populate({
    path: 'show',
    populate: [
      { path: 'movie', select: 'title slug poster duration certification language' },
      { path: 'theatre', select: 'name address city' },
      { path: 'screen' },
    ],
  });

  if (!reservation) {
    throw new AppError('Reservation not found', 404);
  }
  if (String(reservation.user) !== String(req.user._id) && req.user.role !== 'admin') {
    throw new AppError('Not authorized to view this reservation', 403);
  }

  const pricing = await calculateBookingPricing({
    show: reservation.show,
    screen: reservation.show.screen,
    seatNumbers: reservation.seats,
  });

  res.json({
    success: true,
    reservation,
    pricing: {
      seatDetails: pricing.seatDetails,
      ticketAmount: pricing.ticketAmount,
      convenienceFee: pricing.convenienceFee,
      tax: pricing.tax,
      discount: pricing.discount,
      totalAmount: pricing.totalAmount,
    },
  });
});

const deleteReservation = asyncHandler(async (req, res) => {
  await releaseReservation({
    reservationId: req.params.id,
    userId: req.user._id,
    isAdmin: req.user.role === 'admin',
  });
  res.json({ success: true, message: 'Seat reservation released' });
});

module.exports = {
  createReservation,
  getReservationById,
  deleteReservation,
};
