const mongoose = require('mongoose');
const { getAllowedSports, isValidSportFormat } = require('../config/sports');

const gameSchema = new mongoose.Schema(
  {
    host: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Host is required'],
    },
    sport: {
      type: String,
      required: [true, 'Sport is required'],
      enum: {
        values: getAllowedSports(),
        message: 'Sport must be badminton or chess',
      },
      lowercase: true,
      trim: true,
    },
    title: {
      type: String,
      required: [true, 'Title is required'],
      trim: true,
      maxlength: [120, 'Title cannot exceed 120 characters'],
    },
    format: {
      type: String,
      required: [true, 'Format is required'],
      lowercase: true,
      trim: true,
      validate: {
        validator: function validateFormat(value) {
          return isValidSportFormat(this.sport, value);
        },
        message: (props) => `Invalid format "${props.value}" for the selected sport`,
      },
    },
    mode: {
      type: String,
      enum: {
        values: ['in-person'],
        message: 'Only in-person games are supported',
      },
      default: 'in-person',
      required: true,
      lowercase: true,
      trim: true,
    },
    hostPlaying: {
      type: Boolean,
      required: true,
      default: false,
    },
    venueName: {
      type: String,
      required: [true, 'Venue name is required'],
      trim: true,
    },
    city: {
      type: String,
      required: [true, 'City is required'],
      trim: true,
    },
    dateTime: {
      type: Date,
      required: [true, 'Date and time are required'],
    },
    spotsTotal: {
      type: Number,
      required: [true, 'spotsTotal is required'],
      min: [1, 'spotsTotal must be at least 1'],
    },
    spotsFilled: {
      type: Number,
      default: 0,
      min: [0, 'spotsFilled cannot be negative'],
    },
    skillLevel: {
      type: String,
      required: [true, 'Skill level is required'],
      enum: {
        values: ['beginner', 'intermediate', 'advanced'],
        message: 'Skill level must be beginner, intermediate, or advanced',
      },
      lowercase: true,
      trim: true,
    },
    minPoints: {
      type: Number,
      default: 0,
      min: [0, 'Minimum points cannot be negative'],
    },
    chessTimeControl: {
      type: String,
      trim: true,
      default: '',
    },
    description: {
      type: String,
      trim: true,
      default: '',
      maxlength: [1000, 'Description cannot exceed 1000 characters'],
    },
    status: {
      type: String,
      enum: {
        values: ['open', 'full', 'cancelled'],
        message: 'Status must be open, full, or cancelled',
      },
      default: 'open',
    },
  },
  {
    timestamps: true,
  }
);

gameSchema.index({ dateTime: 1, status: 1 });
gameSchema.index({ sport: 1, city: 1, dateTime: 1 });
gameSchema.index({ host: 1, dateTime: 1 });

module.exports = mongoose.model('Game', gameSchema);
