const mongoose = require('mongoose');
const Show = require('../models/Show');
const Screen = require('../models/Screen');
const SeatReservation = require('../models/SeatReservation');
const { getGlobalSettings } = require('../utils/pricing');
const { AppError } = require('../middleware/errorHandler');

const releaseExpiredReservations = async (showId = null) => {
  const now = new Date();
  const resFilter = {
    reservationStatus: 'active',
    expiresAt: { $lte: now },
  };
  if (showId) resFilter.show = showId;

  await SeatReservation.updateMany(resFilter, {
    $set: { reservationStatus: 'expired' },
  });

  const showFilter = showId ? { _id: showId } : {};
  await Show.updateMany(showFilter, {
    $pull: { lockedSeats: { expiresAt: { $lte: now } } },
  });
};

const getShowSeatMap = async (showId, currentUserId = null) => {
  await releaseExpiredReservations(showId);

  const show = await Show.findById(showId)
    .populate('movie', 'title slug poster duration certification language')
    .populate('theatre', 'name address city facilities')
    .populate('screen');

  if (!show) {
    throw new AppError('Show not found', 404);
  }

  const now = new Date();
  const bookedSet = new Set(show.bookedSeats || []);
  const lockMap = new Map();
  for (const lock of show.lockedSeats || []) {
    if (new Date(lock.expiresAt) > now) {
      lockMap.set(lock.seatNumber, {
        isMine: currentUserId ? String(lock.user) === String(currentUserId) : false,
        expiresAt: lock.expiresAt,
      });
    }
  }

  const rows = (show.screen?.seatLayout?.rowConfigs || []).map((rowConfig) => ({
    rowLabel: rowConfig.rowLabel,
    category: rowConfig.category,
    price: show.seatPricing[rowConfig.category],
    seats: rowConfig.seats.map((seat) => {
      let status = 'available';
      let lockedByMe = false;
      if (seat.isBlocked) {
        status = 'blocked';
      } else if (bookedSet.has(seat.seatNumber)) {
        status = 'booked';
      } else if (lockMap.has(seat.seatNumber)) {
        const lockInfo = lockMap.get(seat.seatNumber);
        status = 'locked';
        lockedByMe = lockInfo.isMine;
      }
      return {
        seatNumber: seat.seatNumber,
        row: seat.row,
        col: seat.col,
        category: seat.category,
        price: show.seatPricing[seat.category],
        status,
        lockedByMe,
      };
    }),
  }));

  return {
    show: {
      _id: show._id,
      movie: show.movie,
      theatre: show.theatre,
      screen: {
        _id: show.screen._id,
        name: show.screen.name,
        totalSeats: show.screen.totalSeats,
        aisleAfterCols: show.screen.seatLayout.aisleAfterCols || [],
        cols: show.screen.seatLayout.cols,
      },
      showDate: show.showDate,
      startTime: show.startTime,
      endTime: show.endTime,
      showDateTime: show.showDateTime,
      language: show.language,
      format: show.format,
      seatPricing: show.seatPricing,
      status: show.status,
    },
    rows,
    summary: {
      totalSeats: show.screen.totalSeats,
      bookedCount: bookedSet.size,
      lockedCount: lockMap.size,
      availableCount: Math.max(0, show.screen.totalSeats - bookedSet.size - lockMap.size),
    },
  };
};

const lockSeatsAtomically = async ({ userId, showId, seats }) => {
  const uniqueSeats = [...new Set(seats.map((s) => String(s).trim().toUpperCase()))];
  if (uniqueSeats.length === 0 || uniqueSeats.length > 10) {
    throw new AppError('You must select between 1 and 10 seats', 400);
  }

  await releaseExpiredReservations(showId);

  const show = await Show.findById(showId).populate('screen');
  if (!show) {
    throw new AppError('Show not found', 404);
  }
  if (show.status !== 'scheduled') {
    throw new AppError('This show is not open for booking', 400);
  }
  if (new Date(show.showDateTime) <= new Date()) {
    throw new AppError('Showtime has already started or expired', 400);
  }

  // Validate seats belong to screen and are not blocked
  const validSeatMap = new Map();
  for (const row of show.screen.seatLayout.rowConfigs) {
    for (const cell of row.seats) {
      if (!cell.isBlocked) {
        validSeatMap.set(cell.seatNumber, cell);
      }
    }
  }
  for (const seatNum of uniqueSeats) {
    if (!validSeatMap.has(seatNum)) {
      throw new AppError(`Seat ${seatNum} does not exist or is blocked`, 400);
    }
  }

  // Release any previous active reservation by this same user on this show
  await SeatReservation.updateMany(
    { user: userId, show: showId, reservationStatus: 'active' },
    { $set: { reservationStatus: 'released' } }
  );
  await Show.updateOne(
    { _id: showId },
    { $pull: { lockedSeats: { user: new mongoose.Types.ObjectId(userId) } } }
  );

  const settings = await getGlobalSettings();
  const lockMinutes = settings.reservationLockMinutes || 10;
  const now = new Date();
  const expiresAt = new Date(now.getTime() + lockMinutes * 60 * 1000);

  const reservationId = new mongoose.Types.ObjectId();
  const lockEntries = uniqueSeats.map((seatNumber) => ({
    seatNumber,
    user: userId,
    reservationId,
    expiresAt,
  }));

  // Single-document atomic lock preventing race conditions across concurrent users
  const updatedShow = await Show.findOneAndUpdate(
    {
      _id: showId,
      status: 'scheduled',
      bookedSeats: { $nin: uniqueSeats },
      lockedSeats: {
        $not: {
          $elemMatch: {
            seatNumber: { $in: uniqueSeats },
            expiresAt: { $gt: now },
          },
        },
      },
    },
    {
      $push: { lockedSeats: { $each: lockEntries } },
    },
    { new: true }
  );

  if (!updatedShow) {
    throw new AppError(
      'One or more selected seats were just booked or locked by another user. Please choose different seats.',
      409
    );
  }

  try {
    const reservation = await SeatReservation.create({
      _id: reservationId,
      user: userId,
      show: showId,
      seats: uniqueSeats,
      expiresAt,
      reservationStatus: 'active',
    });

    return reservation;
  } catch (err) {
    // Rollback lock if creating reservation record fails
    await Show.updateOne({ _id: showId }, { $pull: { lockedSeats: { reservationId } } });
    throw err;
  }
};

const releaseReservation = async ({ reservationId, userId, isAdmin = false }) => {
  const reservation = await SeatReservation.findById(reservationId);
  if (!reservation) {
    throw new AppError('Reservation not found', 404);
  }
  if (!isAdmin && String(reservation.user) !== String(userId)) {
    throw new AppError('Not authorized to release this reservation', 403);
  }
  if (reservation.reservationStatus === 'confirmed') {
    throw new AppError('Confirmed reservation cannot be released directly', 400);
  }

  reservation.reservationStatus = 'released';
  await reservation.save();

  await Show.updateOne(
    { _id: reservation.show },
    { $pull: { lockedSeats: { reservationId: reservation._id } } }
  );

  return reservation;
};

const confirmSeatsForBooking = async ({ showId, reservationId, seatNumbers }) => {
  const now = new Date();
  const updateResult = await Show.findOneAndUpdate(
    {
      _id: showId,
      bookedSeats: { $nin: seatNumbers },
    },
    {
      $addToSet: { bookedSeats: { $each: seatNumbers } },
      $pull: { lockedSeats: { seatNumber: { $in: seatNumbers } } },
    },
    { new: true }
  );

  if (!updateResult) {
    throw new AppError('Seats are already permanently booked', 409);
  }

  if (reservationId) {
    await SeatReservation.findByIdAndUpdate(reservationId, {
      $set: { reservationStatus: 'confirmed', expiresAt: now },
    });
  }

  return updateResult;
};

const releaseBookedSeats = async ({ showId, seatNumbers }) => {
  await Show.updateOne(
    { _id: showId },
    { $pull: { bookedSeats: { $in: seatNumbers } } }
  );
};

module.exports = {
  releaseExpiredReservations,
  getShowSeatMap,
  lockSeatsAtomically,
  releaseReservation,
  confirmSeatsForBooking,
  releaseBookedSeats,
};
