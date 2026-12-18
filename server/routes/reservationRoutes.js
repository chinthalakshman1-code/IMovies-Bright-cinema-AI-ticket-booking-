const express = require('express');
const router = express.Router();
const {
  createReservation,
  getReservationById,
  deleteReservation,
} = require('../controllers/reservationController');
const { protect } = require('../middleware/auth');
const { validateBody } = require('../middleware/validate');
const { reservationSchema } = require('../utils/validators');

router.post('/', protect, validateBody(reservationSchema), createReservation);
router.get('/:id', protect, getReservationById);
router.delete('/:id', protect, deleteReservation);

module.exports = router;
