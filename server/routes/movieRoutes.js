const express = require('express');
const router = express.Router();
const {
  getMovies,
  getMovieFiltersMeta,
  getMovieById,
  createMovie,
  updateMovie,
  deleteMovie,
} = require('../controllers/movieController');
const { protect, optionalAuth, authorize } = require('../middleware/auth');

router.get('/', optionalAuth, getMovies);
router.get('/meta/filters', getMovieFiltersMeta);
router.get('/:id', getMovieById);

router.post('/', protect, authorize('admin'), createMovie);
router.put('/:id', protect, authorize('admin'), updateMovie);
router.delete('/:id', protect, authorize('admin'), deleteMovie);

module.exports = router;
