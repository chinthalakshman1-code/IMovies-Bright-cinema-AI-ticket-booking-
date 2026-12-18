const dayjs = require('dayjs');
const User = require('../models/User');
const Movie = require('../models/Movie');
const Theatre = require('../models/Theatre');
const Show = require('../models/Show');
const Booking = require('../models/Booking');
const Payment = require('../models/Payment');
const Settings = require('../models/Settings');
const { AppError, asyncHandler } = require('../middleware/errorHandler');
const { verifySignedQRToken } = require('../utils/tokens');
const { getGlobalSettings } = require('../utils/pricing');
const { finalizeConfirmedBooking } = require('./paymentController');
const { releaseReservation } = require('../services/seatService');
const Notification = require('../models/Notification');

const getDashboardAnalytics = asyncHandler(async (req, res) => {
  const [
    totalUsers,
    totalMovies,
    totalTheatres,
    totalShows,
    totalBookings,
    confirmedBookings,
    cancelledBookings,
    revenueAgg,
    dailyTrend,
    popularMovies,
    popularTheatres,
    recentBookings,
    recentTransactions,
  ] = await Promise.all([
    User.countDocuments({ role: 'user' }),
    Movie.countDocuments({ status: { $ne: 'archived' } }),
    Theatre.countDocuments({ isActive: true }),
    Show.countDocuments({ status: 'scheduled' }),
    Booking.countDocuments(),
    Booking.countDocuments({ bookingStatus: 'confirmed' }),
    Booking.countDocuments({ bookingStatus: 'cancelled' }),
    Booking.aggregate([
      { $match: { bookingStatus: 'confirmed', paymentStatus: 'paid' } },
      { $group: { _id: null, totalRevenue: { $sum: '$totalAmount' } } },
    ]),
    Booking.aggregate([
      {
        $match: {
          bookingStatus: 'confirmed',
          createdAt: { $gte: dayjs().subtract(13, 'day').startOf('day').toDate() },
        },
      },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
          revenue: { $sum: '$totalAmount' },
          bookings: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]),
    Booking.aggregate([
      { $match: { bookingStatus: 'confirmed' } },
      {
        $group: {
          _id: '$movie',
          bookings: { $sum: 1 },
          tickets: { $sum: { $size: '$seats' } },
          revenue: { $sum: '$totalAmount' },
        },
      },
      { $sort: { revenue: -1 } },
      { $limit: 5 },
      {
        $lookup: {
          from: 'movies',
          localField: '_id',
          foreignField: '_id',
          as: 'movie',
        },
      },
      { $unwind: '$movie' },
      {
        $project: {
          _id: 1,
          title: '$movie.title',
          poster: '$movie.poster',
          bookings: 1,
          tickets: 1,
          revenue: 1,
        },
      },
    ]),
    Booking.aggregate([
      { $match: { bookingStatus: 'confirmed' } },
      {
        $group: {
          _id: '$theatre',
          bookings: { $sum: 1 },
          revenue: { $sum: '$totalAmount' },
        },
      },
      { $sort: { bookings: -1 } },
      { $limit: 5 },
      {
        $lookup: {
          from: 'theatres',
          localField: '_id',
          foreignField: '_id',
          as: 'theatre',
        },
      },
      { $unwind: '$theatre' },
      {
        $project: {
          _id: 1,
          name: '$theatre.name',
          city: '$theatre.city',
          bookings: 1,
          revenue: 1,
        },
      },
    ]),
    Booking.find()
      .populate('user', 'name email')
      .populate('movie', 'title')
      .populate('theatre', 'name city')
      .sort({ createdAt: -1 })
      .limit(8),
    Payment.find()
      .populate('user', 'name email')
      .populate('booking', 'bookingId')
      .sort({ createdAt: -1 })
      .limit(8),
  ]);

  const totalRevenue = revenueAgg[0]?.totalRevenue || 0;

  res.json({
    success: true,
    stats: {
      totalUsers,
      totalMovies,
      totalTheatres,
      totalShows,
      totalBookings,
      confirmedBookings,
      cancelledBookings,
      totalRevenue,
    },
    dailyTrend,
    popularMovies,
    popularTheatres,
    recentBookings,
    recentTransactions,
  });
});

const getUsers = asyncHandler(async (req, res) => {
  const { search, role, isActive, page = 1, limit = 20 } = req.query;
  const filter = {};
  if (search && search.trim()) {
    const regex = new RegExp(search.trim(), 'i');
    filter.$or = [{ name: regex }, { email: regex }, { phone: regex }];
  }
  if (role && role !== 'all') filter.role = role;
  if (isActive === 'true') filter.isActive = true;
  if (isActive === 'false') filter.isActive = false;

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(50, Math.max(1, parseInt(limit, 10) || 20));

  const [users, total] = await Promise.all([
    User.find(filter)
      .select('-refreshTokenHash')
      .sort({ createdAt: -1 })
      .skip((pageNum - 1) * limitNum)
      .limit(limitNum),
    User.countDocuments(filter),
  ]);

  res.json({
    success: true,
    users,
    pagination: { page: pageNum, limit: limitNum, total, pages: Math.ceil(total / limitNum) },
  });
});

const getUserBookingHistory = asyncHandler(async (req, res) => {
  const bookings = await Booking.find({ user: req.params.id })
    .populate('movie', 'title')
    .populate('theatre', 'name city')
    .populate('show', 'showDate startTime')
    .sort({ createdAt: -1 });
  res.json({ success: true, bookings });
});

const updateUserAdmin = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { isActive, role } = req.body;

  if (String(id) === String(req.user._id)) {
    if (isActive === false) {
      throw new AppError('You cannot deactivate your own admin account', 400);
    }
    if (role && role !== 'admin') {
      throw new AppError('You cannot demote your own admin role', 400);
    }
  }

  const user = await User.findById(id);
  if (!user) throw new AppError('User not found', 404);

  if (typeof isActive === 'boolean') user.isActive = isActive;
  if (role && ['user', 'admin'].includes(role)) user.role = role;
  await user.save();

  res.json({ success: true, message: 'User updated successfully', user });
});

const getAllBookings = asyncHandler(async (req, res) => {
  const { search, movieId, theatreId, status, date, page = 1, limit = 20 } = req.query;
  const filter = {};

  if (movieId) filter.movie = movieId;
  if (theatreId) filter.theatre = theatreId;
  if (status && status !== 'all') filter.bookingStatus = status;
  if (date) {
    filter.createdAt = {
      $gte: dayjs(date).startOf('day').toDate(),
      $lte: dayjs(date).endOf('day').toDate(),
    };
  }
  if (search && search.trim()) {
    const regex = new RegExp(search.trim(), 'i');
    const matchingUsers = await User.find({
      $or: [{ name: regex }, { email: regex }],
    }).distinct('_id');
    filter.$or = [{ bookingId: regex }, { user: { $in: matchingUsers } }];
  }

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));

  const [bookings, total] = await Promise.all([
    Booking.find(filter)
      .populate('user', 'name email phone')
      .populate('movie', 'title')
      .populate('theatre', 'name city')
      .populate('screen', 'name')
      .populate('show', 'showDate startTime format')
      .sort({ createdAt: -1 })
      .skip((pageNum - 1) * limitNum)
      .limit(limitNum),
    Booking.countDocuments(filter),
  ]);

  res.json({
    success: true,
    bookings,
    pagination: { page: pageNum, limit: limitNum, total, pages: Math.ceil(total / limitNum) },
  });
});

const getAllPayments = asyncHandler(async (req, res) => {
  const { status, page = 1, limit = 20 } = req.query;
  const filter = {};
  if (status && status !== 'all') filter.paymentStatus = status;

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));

  const [payments, total] = await Promise.all([
    Payment.find(filter)
      .populate('user', 'name email')
      .populate({
        path: 'booking',
        select: 'bookingId totalAmount bookingStatus movie',
        populate: { path: 'movie', select: 'title' },
      })
      .sort({ createdAt: -1 })
      .skip((pageNum - 1) * limitNum)
      .limit(limitNum),
    Payment.countDocuments(filter),
  ]);

  res.json({
    success: true,
    payments,
    pagination: { page: pageNum, limit: limitNum, total, pages: Math.ceil(total / limitNum) },
  });
});

const getRevenueAnalytics = asyncHandler(async (req, res) => {
  const days = Math.min(90, Math.max(7, parseInt(req.query.days, 10) || 30));
  const since = dayjs().subtract(days - 1, 'day').startOf('day').toDate();

  const [byDate, byMovie, byCity] = await Promise.all([
    Booking.aggregate([
      { $match: { bookingStatus: 'confirmed', createdAt: { $gte: since } } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
          revenue: { $sum: '$totalAmount' },
          bookings: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]),
    Booking.aggregate([
      { $match: { bookingStatus: 'confirmed' } },
      {
        $group: {
          _id: '$movie',
          revenue: { $sum: '$totalAmount' },
          bookings: { $sum: 1 },
        },
      },
      { $sort: { revenue: -1 } },
      { $limit: 10 },
      { $lookup: { from: 'movies', localField: '_id', foreignField: '_id', as: 'movie' } },
      { $unwind: '$movie' },
      { $project: { title: '$movie.title', revenue: 1, bookings: 1 } },
    ]),
    Booking.aggregate([
      { $match: { bookingStatus: 'confirmed' } },
      { $lookup: { from: 'theatres', localField: 'theatre', foreignField: '_id', as: 't' } },
      { $unwind: '$t' },
      {
        $group: {
          _id: '$t.city',
          revenue: { $sum: '$totalAmount' },
          bookings: { $sum: 1 },
        },
      },
      { $sort: { revenue: -1 } },
    ]),
  ]);

  res.json({ success: true, byDate, byMovie, byCity });
});

const exportBookingReport = asyncHandler(async (req, res) => {
  const { format = 'json', status, fromDate, toDate } = req.query;
  const filter = {};
  if (status && status !== 'all') filter.bookingStatus = status;
  if (fromDate || toDate) {
    filter.createdAt = {};
    if (fromDate) filter.createdAt.$gte = dayjs(fromDate).startOf('day').toDate();
    if (toDate) filter.createdAt.$lte = dayjs(toDate).endOf('day').toDate();
  }

  const bookings = await Booking.find(filter)
    .populate('user', 'name email phone')
    .populate('movie', 'title')
    .populate('theatre', 'name city')
    .populate('show', 'showDate startTime')
    .sort({ createdAt: -1 })
    .limit(1000);

  if (format === 'csv') {
    const header = [
      'BookingID',
      'Customer',
      'Email',
      'Movie',
      'Theatre',
      'City',
      'ShowDate',
      'ShowTime',
      'Seats',
      'TotalAmount',
      'PaymentStatus',
      'BookingStatus',
      'CheckedIn',
      'CreatedAt',
    ].join(',');

    const lines = bookings.map((b) =>
      [
        b.bookingId,
        `"${(b.user?.name || '').replace(/"/g, '""')}"`,
        b.user?.email || '',
        `"${(b.movie?.title || '').replace(/"/g, '""')}"`,
        `"${(b.theatre?.name || '').replace(/"/g, '""')}"`,
        b.theatre?.city || '',
        dayjs(b.show?.showDate).format('YYYY-MM-DD'),
        b.show?.startTime || '',
        `"${b.seats.map((s) => s.seatNumber).join(' ')}"`,
        b.totalAmount,
        b.paymentStatus,
        b.bookingStatus,
        b.checkedInAt ? 'Yes' : 'No',
        dayjs(b.createdAt).format('YYYY-MM-DD HH:mm'),
      ].join(',')
    );

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="imovies-bookings-report.csv"');
    return res.send([header, ...lines].join('\n'));
  }

  res.json({ success: true, count: bookings.length, bookings });
});

const verifyTicket = asyncHandler(async (req, res) => {
  const { code, showId = null, markCheckedIn = false } = req.body;
  if (!code || !String(code).trim()) {
    throw new AppError('Ticket code or QR token is required', 400);
  }

  const raw = String(code).trim();
  let booking = null;

  if (raw.startsWith('IMV.')) {
    const parsed = verifySignedQRToken(raw);
    if (!parsed.valid) {
      return res.json({
        success: true,
        status: 'invalid',
        message: 'Invalid or tampered QR ticket signature',
      });
    }
    booking = await Booking.findOne({ bookingId: parsed.bookingId })
      .populate('user', 'name email phone')
      .populate('movie', 'title poster duration certification')
      .populate('theatre', 'name city')
      .populate('screen', 'name')
      .populate('show', 'showDate startTime format language');

    if (booking) {
      const strictCheck = verifySignedQRToken(raw, booking.show?._id || booking.show);
      if (!strictCheck.valid || booking.qrVerificationToken !== raw) {
        return res.json({
          success: true,
          status: 'invalid',
          message: 'QR verification token does not match booking record',
        });
      }
    }
  } else {
    booking = await Booking.findOne({ bookingId: raw.toUpperCase() })
      .populate('user', 'name email phone')
      .populate('movie', 'title poster duration certification')
      .populate('theatre', 'name city')
      .populate('screen', 'name')
      .populate('show', 'showDate startTime format language');
  }

  if (!booking) {
    return res.json({
      success: true,
      status: 'invalid',
      message: 'No ticket found for this verification code',
    });
  }

  if (booking.bookingStatus === 'cancelled') {
    return res.json({
      success: true,
      status: 'cancelled',
      message: 'This ticket has been cancelled and is no longer valid',
      booking,
    });
  }

  if (booking.bookingStatus !== 'confirmed' || booking.paymentStatus !== 'paid') {
    return res.json({
      success: true,
      status: 'invalid',
      message: `Ticket is not confirmed (status: ${booking.bookingStatus}, payment: ${booking.paymentStatus})`,
      booking,
    });
  }

  if (showId && String(booking.show._id) !== String(showId)) {
    return res.json({
      success: true,
      status: 'invalid',
      message: 'Ticket does not belong to the selected show',
      booking,
    });
  }

  if (booking.checkedInAt) {
    return res.json({
      success: true,
      status: 'already_checked_in',
      message: `Ticket was already checked in at ${dayjs(booking.checkedInAt).format(
        'DD MMM YYYY, HH:mm'
      )}`,
      booking,
    });
  }

  if (markCheckedIn) {
    booking.checkedInAt = new Date();
    booking.checkedInBy = req.user._id;
    await booking.save();

    return res.json({
      success: true,
      status: 'checked_in',
      message: 'Ticket verified and checked in successfully!',
      booking,
    });
  }

  res.json({
    success: true,
    status: 'valid',
    message: 'Valid ticket! Ready for check-in.',
    booking,
  });
});

const getSettings = asyncHandler(async (req, res) => {
  const settings = await getGlobalSettings();
  res.json({ success: true, settings });
});

const updateSettings = asyncHandler(async (req, res) => {
  const settings = await Settings.findOneAndUpdate(
    { key: 'global' },
    { $set: req.body },
    { new: true, upsert: true, runValidators: true }
  );
  res.json({ success: true, message: 'Platform settings updated', settings });
});

const approvePayment = asyncHandler(async (req, res) => {
  const payment = await Payment.findById(req.params.id);
  if (!payment) {
    throw new AppError('Payment record not found', 404);
  }
  if (payment.paymentStatus === 'captured') {
    const existingBooking = await Booking.findById(payment.booking);
    return res.json({
      success: true,
      message: 'Payment already verified and approved',
      payment,
      booking: existingBooking,
    });
  }

  const booking = await Booking.findById(payment.booking);
  if (!booking) {
    throw new AppError('Associated booking not found', 404);
  }
  if (booking.bookingStatus === 'cancelled') {
    throw new AppError('Cannot approve payment for a cancelled booking', 400);
  }

  payment.paymentStatus = 'captured';
  payment.verifiedBy = req.user._id;
  payment.verifiedAt = new Date();
  await payment.save();

  const confirmedBooking = await finalizeConfirmedBooking({ booking, payment });

  res.json({
    success: true,
    message: 'Payment verified and ticket confirmed!',
    payment,
    booking: confirmedBooking,
  });
});

const rejectPayment = asyncHandler(async (req, res) => {
  const { reason = 'UTR / UPI payment could not be verified on My QR' } = req.body || {};
  const payment = await Payment.findById(req.params.id);
  if (!payment) {
    throw new AppError('Payment record not found', 404);
  }
  if (payment.paymentStatus === 'captured') {
    throw new AppError('Already captured payment cannot be rejected', 400);
  }

  payment.paymentStatus = 'failed';
  payment.failureReason = reason;
  payment.verifiedBy = req.user._id;
  payment.verifiedAt = new Date();
  await payment.save();

  const booking = await Booking.findById(payment.booking);
  if (booking && booking.bookingStatus !== 'confirmed') {
    booking.paymentStatus = 'failed';
    booking.bookingStatus = 'cancelled';
    booking.cancellationReason = reason;
    await booking.save();

    if (booking.reservation) {
      await releaseReservation({
        reservationId: booking.reservation,
        userId: booking.user,
        isAdmin: true,
      }).catch(() => {});
    }

    await Notification.create({
      user: booking.user,
      title: 'Payment Verification Failed',
      message: `Booking ${booking.bookingId} payment was rejected: ${reason}`,
      type: 'payment',
    });
  }

  res.json({
    success: true,
    message: 'Payment rejected and seats released',
    payment,
  });
});

module.exports = {
  getDashboardAnalytics,
  getUsers,
  getUserBookingHistory,
  updateUserAdmin,
  getAllBookings,
  getAllPayments,
  approvePayment,
  rejectPayment,
  getRevenueAnalytics,
  exportBookingReport,
  verifyTicket,
  getSettings,
  updateSettings,
};
