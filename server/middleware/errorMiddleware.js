const AppError = require('../utils/AppError');

function notFound(req, res, next) {
  next(new AppError(`Route not found: ${req.originalUrl}`, 404));
}

function errorHandler(err, req, res, next) {
  let statusCode = err.statusCode || 500;
  let message = err.message || 'Internal Server Error';

  // Invalid MongoDB ObjectId (e.g., /api/games/not-an-id)
  if (err.name === 'CastError') {
    statusCode = 400;
    message = `Invalid ${err.path || 'ID'} format`;
  }

  // MongoDB duplicate key error (unique email or unique game+user join request)
  if (err.code === 11000) {
    statusCode = 409;
    const keys = err.keyPattern ? Object.keys(err.keyPattern) : [];
    if (keys.includes('email')) {
      message = 'An account with this email already exists';
    } else if (keys.includes('game') && keys.includes('user')) {
      message = 'You have already sent a join request for this game';
    } else {
      message = 'Duplicate value violates a unique constraint';
    }
  }

  // Mongoose schema validation error
  if (err.name === 'ValidationError') {
    statusCode = 400;
    const messages = Object.values(err.errors).map((e) => e.message);
    message = messages.join(', ');
  }

  // JWT verification errors
  if (err.name === 'JsonWebTokenError') {
    statusCode = 401;
    message = 'Invalid authentication token';
  }

  if (err.name === 'TokenExpiredError') {
    statusCode = 401;
    message = 'Authentication token has expired';
  }

  res.status(statusCode).json({
    success: false,
    message,
  });
}

module.exports = { notFound, errorHandler };
