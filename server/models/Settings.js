const mongoose = require('mongoose');

const settingsSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      unique: true,
      default: 'global',
    },
    convenienceFeePercent: {
      type: Number,
      default: 6,
      min: 0,
      max: 30,
    },
    taxPercent: {
      type: Number,
      default: 18, // GST on convenience fee or ticket
      min: 0,
      max: 30,
    },
    reservationLockMinutes: {
      type: Number,
      default: 10,
      min: 3,
      max: 30,
    },
    merchantPayment: {
      upiId: {
        type: String,
        trim: true,
        default: 'imovies@upi',
      },
      merchantName: {
        type: String,
        trim: true,
        default: 'IMovies Cinemas',
      },
      customQrImageUrl: {
        type: String,
        trim: true,
        default: '',
      },
      paymentInstructions: {
        type: String,
        trim: true,
        default:
          'Scan the My QR code with GPay, PhonePe, Paytm, or any UPI app, pay the exact total amount, and submit your 12-digit UTR / Transaction Reference ID below.',
      },
    },
    cancellationPolicy: {
      allowCancellation: { type: Boolean, default: true },
      cutoffHoursBeforeShow: { type: Number, default: 2 },
      tiers: {
        type: [
          {
            hoursBeforeShow: { type: Number, required: true },
            refundPercent: { type: Number, required: true },
          },
        ],
        default: [
          { hoursBeforeShow: 24, refundPercent: 90 },
          { hoursBeforeShow: 6, refundPercent: 75 },
          { hoursBeforeShow: 2, refundPercent: 50 },
        ],
      },
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model('Settings', settingsSchema);
