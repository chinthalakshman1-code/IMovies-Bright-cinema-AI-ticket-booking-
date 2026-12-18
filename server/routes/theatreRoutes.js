const express = require('express');
const router = express.Router();
const {
  getCities,
  createCity,
  updateCity,
  deleteCity,
  getTheatres,
  getTheatreById,
  createTheatre,
  updateTheatre,
  deleteTheatre,
  createScreen,
  updateScreen,
  deleteScreen,
} = require('../controllers/theatreController');
const { protect, authorize } = require('../middleware/auth');

// City endpoints
router.get('/cities', getCities);
router.post('/cities', protect, authorize('admin'), createCity);
router.put('/cities/:id', protect, authorize('admin'), updateCity);
router.delete('/cities/:id', protect, authorize('admin'), deleteCity);

// Theatre endpoints
router.get('/', getTheatres);
router.get('/:id', getTheatreById);
router.post('/', protect, authorize('admin'), createTheatre);
router.put('/:id', protect, authorize('admin'), updateTheatre);
router.delete('/:id', protect, authorize('admin'), deleteTheatre);

// Screen endpoints
router.post('/:theatreId/screens', protect, authorize('admin'), createScreen);
router.put('/screens/:screenId', protect, authorize('admin'), updateScreen);
router.delete('/screens/:screenId', protect, authorize('admin'), deleteScreen);

module.exports = router;
