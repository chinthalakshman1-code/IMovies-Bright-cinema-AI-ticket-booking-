const express = require('express');
const router = express.Router();
const {
  createBooking,
  getMyBookings,
  getBookingById,
  downloadTicketPdf,
  cancelBooking,
} = require('../controllers/bookingController');
const { protect } = require('../middleware/auth');
const { validateBody } = require('../middleware/validate');
const { createBookingSchema } = require('../utils/validators');

router.post('/', protect, validateBody(createBookingSchema), createBooking);
router.get('/my-bookings', protect, getMyBookings);
router.get('/:id', protect, getBookingById);
router.post('/:id/cancel', protect, cancelBooking);
router.get('/:id/ticket', protect, downloadTicketPdf);

module.exports = router;
