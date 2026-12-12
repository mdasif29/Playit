require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const User = require('../models/User');
const Game = require('../models/Game');
const JoinRequest = require('../models/JoinRequest');

process.env.JWT_SECRET = process.env.JWT_SECRET || 'test_jwt_secret_for_jest_only';
const TEST_URI =
  process.env.MONGO_URI_TEST || 'mongodb://127.0.0.1:27017/play-partner-finder-test';

async function setupTestDB() {
  await mongoose.connect(TEST_URI, { serverSelectionTimeoutMS: 3000 });
}

async function clearTestDB() {
  if (mongoose.connection.readyState !== 1) return;
  await JoinRequest.deleteMany({});
  await Game.deleteMany({});
  await User.deleteMany({});
}

async function teardownTestDB() {
  if (mongoose.connection.readyState === 1) {
    await clearTestDB();
    await mongoose.connection.close();
  }
}

module.exports = {
  setupTestDB,
  clearTestDB,
  teardownTestDB,
};
