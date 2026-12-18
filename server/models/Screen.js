const mongoose = require('mongoose');

const seatCellSchema = new mongoose.Schema(
  {
    seatNumber: { type: String, required: true, trim: true },
    row: { type: String, required: true, trim: true },
    col: { type: Number, required: true },
    category: {
      type: String,
      enum: ['Platinum', 'Gold', 'Silver'],
      required: true,
    },
    isBlocked: { type: Boolean, default: false },
  },
  { _id: false }
);

const rowConfigSchema = new mongoose.Schema(
  {
    rowLabel: { type: String, required: true, trim: true },
    category: {
      type: String,
      enum: ['Platinum', 'Gold', 'Silver'],
      required: true,
    },
    seats: {
      type: [seatCellSchema],
      default: [],
    },
  },
  { _id: false }
);

const screenSchema = new mongoose.Schema(
  {
    theatre: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Theatre',
      required: true,
    },
    name: {
      type: String,
      required: [true, 'Screen name is required'],
      trim: true,
    },
    totalSeats: {
      type: Number,
      required: true,
      min: 1,
    },
    seatLayout: {
      rows: { type: Number, required: true, min: 1, max: 26 },
      cols: { type: Number, required: true, min: 4, max: 30 },
      aisleAfterCols: { type: [Number], default: [] },
      rowConfigs: {
        type: [rowConfigSchema],
        required: true,
      },
    },
    seatCategories: {
      Platinum: {
        price: { type: Number, default: 350 },
        rows: { type: [String], default: ['A'] },
      },
      Gold: {
        price: { type: Number, default: 250 },
        rows: { type: [String], default: ['B', 'C'] },
      },
      Silver: {
        price: { type: Number, default: 180 },
        rows: { type: [String], default: ['D', 'E'] },
      },
    },
    supportedFormats: {
      type: [String],
      default: ['2D'],
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

screenSchema.index({ theatre: 1, name: 1 }, { unique: true });

module.exports = mongoose.model('Screen', screenSchema);
