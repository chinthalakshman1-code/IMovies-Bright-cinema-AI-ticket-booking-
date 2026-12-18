const mongoose = require('mongoose');

const castMemberSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    role: { type: String, trim: true, default: 'Actor' },
    image: { type: String, default: '' },
  },
  { _id: false }
);

const crewMemberSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    role: { type: String, trim: true, default: 'Crew' },
    department: { type: String, trim: true, default: 'Production' },
    image: { type: String, default: '' },
  },
  { _id: false }
);

const movieSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Movie title is required'],
      trim: true,
      maxlength: [160, 'Title cannot exceed 160 characters'],
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    description: {
      type: String,
      required: [true, 'Description is required'],
      trim: true,
      maxlength: [2000, 'Description cannot exceed 2000 characters'],
    },
    poster: {
      type: String,
      required: [true, 'Poster URL is required'],
      trim: true,
    },
    posterPublicId: {
      type: String,
      default: '',
    },
    backdrop: {
      type: String,
      required: [true, 'Backdrop URL is required'],
      trim: true,
    },
    backdropPublicId: {
      type: String,
      default: '',
    },
    trailerUrl: {
      type: String,
      trim: true,
      default: '',
    },
    genre: {
      type: [String],
      required: [true, 'At least one genre is required'],
      validate: [(v) => Array.isArray(v) && v.length > 0, 'At least one genre is required'],
    },
    language: {
      type: [String],
      required: [true, 'At least one language is required'],
      validate: [(v) => Array.isArray(v) && v.length > 0, 'At least one language is required'],
    },
    duration: {
      type: Number,
      required: [true, 'Duration in minutes is required'],
      min: [30, 'Duration must be at least 30 minutes'],
      max: [400, 'Duration cannot exceed 400 minutes'],
    },
    releaseDate: {
      type: Date,
      required: [true, 'Release date is required'],
    },
    certification: {
      type: String,
      enum: ['U', 'UA', 'U/A 7+', 'U/A 13+', 'U/A 16+', 'A', 'S'],
      default: 'UA',
    },
    cast: {
      type: [castMemberSchema],
      default: [],
    },
    crew: {
      type: [crewMemberSchema],
      default: [],
    },
    director: {
      type: String,
      required: [true, 'Director name is required'],
      trim: true,
    },
    rating: {
      type: Number,
      min: 0,
      max: 10,
      default: 0,
    },
    votesCount: {
      type: Number,
      min: 0,
      default: 0,
    },
    popularity: {
      type: Number,
      default: 50,
    },
    isFeatured: {
      type: Boolean,
      default: false,
    },
    isTrending: {
      type: Boolean,
      default: false,
    },
    isRecommended: {
      type: Boolean,
      default: false,
    },
    formats: {
      type: [String],
      default: ['2D'],
    },
    status: {
      type: String,
      enum: ['now_showing', 'coming_soon', 'archived'],
      default: 'now_showing',
    },
  },
  {
    timestamps: true,
  }
);

movieSchema.index({ status: 1, releaseDate: -1 });
movieSchema.index(
  { title: 'text', description: 'text', director: 'text' },
  { language_override: 'textSearchLang' }
);
movieSchema.index({ genre: 1, rating: -1 });
movieSchema.index({ language: 1, rating: -1 });

module.exports = mongoose.model('Movie', movieSchema);
