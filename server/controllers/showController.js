const dayjs = require('dayjs');
const Show = require('../models/Show');
const Movie = require('../models/Movie');
const Theatre = require('../models/Theatre');
const Screen = require('../models/Screen');
const { AppError, asyncHandler } = require('../middleware/errorHandler');
const { getShowSeatMap } = require('../services/seatService');

const parseShowDateTime = (dateStr, timeStr) => {
  const baseDate = dayjs(dateStr).format('YYYY-MM-DD');
  return new Date(`${baseDate}T${timeStr}:00`);
};

const toMinutes = (hhmm) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};

const minutesToHHMM = (mins) => {
  const clamped = ((mins % 1440) + 1440) % 1440;
  const h = String(Math.floor(clamped / 60)).padStart(2, '0');
  const m = String(clamped % 60).padStart(2, '0');
  return `${h}:${m}`;
};

const getShows = asyncHandler(async (req, res) => {
  const { movieId, theatreId, city, date, format, language, includePast } = req.query;
  const filter = {};

  if (movieId) filter.movie = movieId;
  if (theatreId) filter.theatre = theatreId;
  if (format && format !== 'All') filter.format = format;
  if (language && language !== 'All') filter.language = language;

  if (date) {
    const start = dayjs(date).startOf('day').toDate();
    const end = dayjs(date).endOf('day').toDate();
    filter.showDate = { $gte: start, $lte: end };
  }

  if (includePast !== 'true') {
    filter.status = 'scheduled';
    filter.showDateTime = { $gte: new Date() };
  }

  if (city && city !== 'All') {
    const escaped = city.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const theatresInCity = await Theatre.find({
      city: new RegExp(`^${escaped}$`, 'i'),
      isActive: true,
    }).distinct('_id');
    filter.theatre = theatreId
      ? filter.theatre
      : { $in: theatresInCity };
  }

  const shows = await Show.find(filter)
    .populate('movie', 'title slug poster duration certification language genre')
    .populate('theatre', 'name address city facilities rating')
    .populate('screen', 'name totalSeats supportedFormats')
    .sort({ showDateTime: 1 });

  const enriched = shows.map((s) => {
    const now = new Date();
    const activeLockCount = (s.lockedSeats || []).filter((l) => new Date(l.expiresAt) > now).length;
    const totalSeats = s.screen?.totalSeats || 60;
    const bookedCount = (s.bookedSeats || []).length;
    return {
      _id: s._id,
      movie: s.movie,
      theatre: s.theatre,
      screen: s.screen,
      showDate: s.showDate,
      startTime: s.startTime,
      endTime: s.endTime,
      showDateTime: s.showDateTime,
      language: s.language,
      format: s.format,
      seatPricing: s.seatPricing,
      status: s.status,
      availableSeats: Math.max(0, totalSeats - bookedCount - activeLockCount),
      totalSeats,
    };
  });

  res.json({ success: true, shows: enriched });
});

const getShowById = asyncHandler(async (req, res) => {
  const show = await Show.findById(req.params.id)
    .populate('movie')
    .populate('theatre')
    .populate('screen');

  if (!show) {
    throw new AppError('Show not found', 404);
  }
  res.json({ success: true, show });
});

const getShowSeats = asyncHandler(async (req, res) => {
  const data = await getShowSeatMap(req.params.id, req.user?._id);
  res.json({ success: true, ...data });
});

const createShow = asyncHandler(async (req, res) => {
  const { movieId, theatreId, screenId, showDate, startTime, language, format, seatPricing } =
    req.body;

  const [movie, theatre, screen] = await Promise.all([
    Movie.findById(movieId),
    Theatre.findById(theatreId),
    Screen.findById(screenId),
  ]);

  if (!movie) throw new AppError('Movie not found', 404);
  if (!theatre) throw new AppError('Theatre not found', 404);
  if (!screen || String(screen.theatre) !== String(theatre._id)) {
    throw new AppError('Screen does not belong to the specified theatre', 400);
  }

  const startMins = toMinutes(startTime);
  const endMins = startMins + movie.duration + 20; // 20-min buffer for trailers/cleaning
  const endTime = req.body.endTime || minutesToHHMM(endMins);

  const normalizedDate = dayjs(showDate).startOf('day').toDate();
  const showDateTime = parseShowDateTime(showDate, startTime);

  // Check overlapping shows on same screen and date
  const sameDayShows = await Show.find({
    screen: screen._id,
    showDate: {
      $gte: dayjs(showDate).startOf('day').toDate(),
      $lte: dayjs(showDate).endOf('day').toDate(),
    },
    status: { $ne: 'cancelled' },
  });

  for (const existing of sameDayShows) {
    const exStart = toMinutes(existing.startTime);
    const exEnd = toMinutes(existing.endTime);
    if (startMins < exEnd && endMins > exStart) {
      throw new AppError(
        `Showtime overlaps with an existing show (${existing.startTime} - ${existing.endTime}) on ${screen.name}`,
        409
      );
    }
  }

  const show = await Show.create({
    movie: movie._id,
    theatre: theatre._id,
    screen: screen._id,
    showDate: normalizedDate,
    startTime,
    endTime,
    showDateTime,
    language: language || movie.language[0] || 'English',
    format: format || '2D',
    seatPricing: seatPricing || {
      Platinum: screen.seatCategories?.Platinum?.price || 350,
      Gold: screen.seatCategories?.Gold?.price || 250,
      Silver: screen.seatCategories?.Silver?.price || 180,
    },
  });

  res.status(201).json({
    success: true,
    message: 'Show scheduled successfully',
    show,
  });
});

const updateShow = asyncHandler(async (req, res) => {
  const show = await Show.findById(req.params.id);
  if (!show) throw new AppError('Show not found', 404);

  const { showDate, startTime, endTime, language, format, seatPricing, status } = req.body;
  if (showDate) show.showDate = dayjs(showDate).startOf('day').toDate();
  if (startTime) show.startTime = startTime;
  if (endTime) show.endTime = endTime;
  if (showDate || startTime) {
    show.showDateTime = parseShowDateTime(show.showDate, show.startTime);
  }
  if (language) show.language = language;
  if (format) show.format = format;
  if (seatPricing) show.seatPricing = seatPricing;
  if (status) show.status = status;

  await show.save();
  res.json({ success: true, message: 'Show updated successfully', show });
});

const deleteShow = asyncHandler(async (req, res) => {
  const show = await Show.findById(req.params.id);
  if (!show) throw new AppError('Show not found', 404);
  if (show.bookedSeats.length > 0) {
    show.status = 'cancelled';
    await show.save();
    return res.json({
      success: true,
      message: 'Show has existing bookings, so it was marked as cancelled instead of deleted.',
    });
  }
  await show.deleteOne();
  res.json({ success: true, message: 'Show deleted successfully' });
});

module.exports = {
  getShows,
  getShowById,
  getShowSeats,
  createShow,
  updateShow,
  deleteShow,
};
