const express = require('express');
const router = express.Router();
const {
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
} = require('../controllers/adminController');
const { protect, authorize } = require('../middleware/auth');

router.use(protect, authorize('admin'));

router.get('/dashboard', getDashboardAnalytics);
router.get('/users', getUsers);
router.get('/users/:id/bookings', getUserBookingHistory);
router.put('/users/:id', updateUserAdmin);
router.get('/bookings', getAllBookings);
router.get('/payments', getAllPayments);
router.post('/payments/:id/approve', approvePayment);
router.post('/payments/:id/reject', rejectPayment);
router.get('/revenue', getRevenueAnalytics);
router.get('/reports', exportBookingReport);
router.post('/verify-ticket', verifyTicket);
router.get('/settings', getSettings);
router.put('/settings', updateSettings);

module.exports = router;
