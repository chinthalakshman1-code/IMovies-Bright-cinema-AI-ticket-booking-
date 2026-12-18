const mongoose = require('mongoose');
const Movie = require('../models/Movie');
const Show = require('../models/Show');
const Theatre = require('../models/Theatre');
const { AppError, asyncHandler } = require('../middleware/errorHandler');
const { deleteCloudinaryAsset } = require('../services/cloudinaryService');
const { normalizeTrailerUrl } = require('../utils/trailer');

const makeSlug = (title) =>
  title
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

const getMovies = asyncHandler(async (req, res) => {
  const {
    search,
    genre,
    language,
    minRating,
    year,
    status,
    trending,
    recommended,
    featured,
    city,
    sort = 'popularity',
    page = 1,
    limit = 12,
  } = req.query;

  const filter = {};

  if (city && city !== 'All' && city !== 'All India') {
    const escaped = city.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const theatreIds = await Theatre.find({
      city: new RegExp(`^${escaped}$`, 'i'),
      isActive: true,
    }).distinct('_id');
    const movieIdsInCity = await Show.find({
      theatre: { $in: theatreIds },
      status: 'scheduled',
      showDateTime: { $gte: new Date() },
    }).distinct('movie');
    filter._id = { $in: movieIdsInCity };
  }

  if (search && search.trim()) {
    const regex = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [
      { title: regex },
      { director: regex },
      { genre: regex },
      { 'cast.name': regex },
      { 'crew.name': regex },
    ];
  }

  if (genre && genre !== 'All') {
    filter.genre = { $in: genre.split(',').map((g) => g.trim()) };
  }

  if (language && language !== 'All') {
    filter.language = { $in: language.split(',').map((l) => l.trim()) };
  }

  if (minRating) {
    filter.rating = { $gte: Number(minRating) };
  }

  if (year) {
    const y = Number(year);
    if (!Number.isNaN(y)) {
      filter.releaseDate = {
        $gte: new Date(`${y}-01-01T00:00:00.000Z`),
        $lte: new Date(`${y}-12-31T23:59:59.999Z`),
      };
    }
  }

  if (status && status !== 'all') {
    filter.status = status;
  } else if (!req.user || req.user.role !== 'admin') {
    filter.status = { $ne: 'archived' };
  }

  if (trending === 'true') filter.isTrending = true;
  if (recommended === 'true') filter.isRecommended = true;
  if (featured === 'true') filter.isFeatured = true;

  const sortMap = {
    popularity: { popularity: -1, rating: -1 },
    rating: { rating: -1, votesCount: -1 },
    alphabetical: { title: 1 },
    latest: { releaseDate: -1 },
  };
  const sortOption = sortMap[sort] || sortMap.popularity;

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(50, Math.max(1, parseInt(limit, 10) || 12));
  const skip = (pageNum - 1) * limitNum;

  const [movies, total] = await Promise.all([
    Movie.find(filter).sort(sortOption).skip(skip).limit(limitNum),
    Movie.countDocuments(filter),
  ]);

  res.json({
    success: true,
    movies,
    pagination: {
      page: pageNum,
      limit: limitNum,
      total,
      pages: Math.ceil(total / limitNum),
    },
  });
});

const getMovieFiltersMeta = asyncHandler(async (req, res) => {
  const [genres, languages] = await Promise.all([
    Movie.distinct('genre', { status: { $ne: 'archived' } }),
    Movie.distinct('language', { status: { $ne: 'archived' } }),
  ]);

  res.json({
    success: true,
    genres: genres.sort(),
    languages: languages.sort(),
  });
});

const getMovieById = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const query = mongoose.Types.ObjectId.isValid(id) ? { _id: id } : { slug: id };

  const movie = await Movie.findOne(query);
  if (!movie) {
    throw new AppError('Movie not found', 404);
  }

  const now = new Date();
  const activeShows = await Show.find({
    movie: movie._id,
    status: 'scheduled',
    showDateTime: { $gte: now },
  })
    .populate('theatre', 'name city address facilities rating')
    .populate('screen', 'name totalSeats')
    .sort({ showDateTime: 1 });

  const citiesSet = new Set();
  for (const show of activeShows) {
    if (show.theatre?.city) citiesSet.add(show.theatre.city);
  }

  res.json({
    success: true,
    movie,
    availableCities: Array.from(citiesSet).sort(),
    upcomingShowCount: activeShows.length,
  });
});

const createMovie = asyncHandler(async (req, res) => {
  const data = { ...req.body };
  if (data.trailerUrl) {
    data.trailerUrl = normalizeTrailerUrl(data.trailerUrl);
  }
  const baseSlug = makeSlug(data.title);
  const existingSlug = await Movie.findOne({ slug: baseSlug });
  data.slug = existingSlug ? `${baseSlug}-${Date.now().toString().slice(-4)}` : baseSlug;

  const movie = await Movie.create(data);

  res.status(201).json({
    success: true,
    message: 'Movie created successfully',
    movie,
  });
});

const updateMovie = asyncHandler(async (req, res) => {
  const movie = await Movie.findById(req.params.id);
  if (!movie) {
    throw new AppError('Movie not found', 404);
  }

  const updates = { ...req.body };
  if (updates.trailerUrl !== undefined) {
    updates.trailerUrl = normalizeTrailerUrl(updates.trailerUrl);
  }
  if (updates.title && updates.title !== movie.title) {
    const baseSlug = makeSlug(updates.title);
    const conflict = await Movie.findOne({ slug: baseSlug, _id: { $ne: movie._id } });
    updates.slug = conflict ? `${baseSlug}-${Date.now().toString().slice(-4)}` : baseSlug;
  }

  Object.assign(movie, updates);
  await movie.save();

  res.json({
    success: true,
    message: 'Movie updated successfully',
    movie,
  });
});

const deleteMovie = asyncHandler(async (req, res) => {
  const movie = await Movie.findById(req.params.id);
  if (!movie) {
    throw new AppError('Movie not found', 404);
  }

  if (movie.posterPublicId) await deleteCloudinaryAsset(movie.posterPublicId);
  if (movie.backdropPublicId) await deleteCloudinaryAsset(movie.backdropPublicId);

  await movie.deleteOne();

  res.json({
    success: true,
    message: 'Movie deleted successfully',
  });
});

module.exports = {
  getMovies,
  getMovieFiltersMeta,
  getMovieById,
  createMovie,
  updateMovie,
  deleteMovie,
};
