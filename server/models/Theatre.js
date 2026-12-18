const mongoose = require('mongoose');

const theatreSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Theatre name is required'],
      trim: true,
      maxlength: [140, 'Theatre name cannot exceed 140 characters'],
    },
    address: {
      type: String,
      required: [true, 'Theatre address is required'],
      trim: true,
    },
    city: {
      type: String,
      required: [true, 'City is required'],
      trim: true,
    },
    contactNumber: {
      type: String,
      required: [true, 'Contact number is required'],
      trim: true,
    },
    facilities: {
      type: [String],
      default: ['Dolby Atmos', 'Parking', 'Food Court'],
    },
    screens: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Screen',
      },
    ],
    rating: {
      type: Number,
      min: 0,
      max: 5,
      default: 4.5,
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

theatreSchema.index({ city: 1, isActive: 1 });
theatreSchema.index({ name: 1, city: 1 }, { unique: true });

module.exports = mongoose.model('Theatre', theatreSchema);
