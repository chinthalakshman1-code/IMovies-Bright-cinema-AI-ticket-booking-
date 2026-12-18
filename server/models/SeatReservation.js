const mongoose = require('mongoose');

const seatReservationSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    show: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Show',
      required: true,
    },
    seats: {
      type: [String],
      required: true,
      validate: [(v) => Array.isArray(v) && v.length > 0 && v.length <= 10, 'Select 1 to 10 seats'],
    },
    expiresAt: {
      type: Date,
      required: true,
    },
    reservationStatus: {
      type: String,
      enum: ['active', 'confirmed', 'expired', 'released'],
      default: 'active',
    },
  },
  {
    timestamps: true,
  }
);

seatReservationSchema.index({ expiresAt: 1 });
seatReservationSchema.index({ show: 1, reservationStatus: 1, expiresAt: 1 });
seatReservationSchema.index({ user: 1, reservationStatus: 1 });

module.exports = mongoose.model('SeatReservation', seatReservationSchema);
