const mongoose = require('mongoose');

const showSchema = new mongoose.Schema(
  {
    movie: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Movie',
      required: true,
    },
    theatre: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Theatre',
      required: true,
    },
    screen: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Screen',
      required: true,
    },
    showDate: {
      type: Date,
      required: true,
    },
    startTime: {
      type: String,
      required: true, // HH:mm 24h format e.g. "18:30"
      match: [/^\d{2}:\d{2}$/, 'startTime must be HH:mm'],
    },
    endTime: {
      type: String,
      required: true,
      match: [/^\d{2}:\d{2}$/, 'endTime must be HH:mm'],
    },
    showDateTime: {
      type: Date,
      required: true,
    },
    language: {
      type: String,
      required: true,
      trim: true,
    },
    format: {
      type: String,
      enum: ['2D', '3D', 'IMAX', '4DX'],
      default: '2D',
    },
    seatPricing: {
      Platinum: { type: Number, required: true, min: 1 },
      Gold: { type: Number, required: true, min: 1 },
      Silver: { type: Number, required: true, min: 1 },
    },
    bookedSeats: {
      type: [String],
      default: [],
    },
    lockedSeats: {
      type: [
        {
          seatNumber: { type: String, required: true },
          user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
          reservationId: { type: mongoose.Schema.Types.ObjectId, ref: 'SeatReservation', required: true },
          expiresAt: { type: Date, required: true },
        },
      ],
      default: [],
    },
    status: {
      type: String,
      enum: ['scheduled', 'cancelled', 'completed'],
      default: 'scheduled',
    },
  },
  {
    timestamps: true,
  }
);

showSchema.index({ showDate: 1, screen: 1 });
showSchema.index({ movie: 1, showDateTime: 1, status: 1 });
showSchema.index({ theatre: 1, showDate: 1 });

module.exports = mongoose.model('Show', showSchema);
