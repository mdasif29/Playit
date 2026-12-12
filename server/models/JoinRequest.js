const mongoose = require('mongoose');

const joinRequestSchema = new mongoose.Schema(
  {
    game: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Game',
      required: [true, 'Game is required'],
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User is required'],
    },
    status: {
      type: String,
      enum: {
        values: ['pending', 'accepted', 'rejected', 'removed', 'cancelled'],
        message: 'Invalid join request status',
      },
      default: 'pending',
    },
    attendance: {
      type: String,
      enum: {
        values: ['none', 'attended', 'no-show'],
        message: 'Attendance must be none, attended, or no-show',
      },
      default: 'none',
    },
  },
  {
    timestamps: true,
  }
);

// Prevent duplicate join requests by the same user for the same game
joinRequestSchema.index({ game: 1, user: 1 }, { unique: true });
joinRequestSchema.index({ user: 1, createdAt: -1 });

module.exports = mongoose.model('JoinRequest', joinRequestSchema);
