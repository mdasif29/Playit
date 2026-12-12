const express = require('express');
const { body } = require('express-validator');
const {
  respondToJoinRequest,
  removeAcceptedPlayer,
  cancelMyJoinRequest,
  getMyJoinRequests,
  markAttendance,
} = require('../controllers/requestController');
const { protect } = require('../middleware/authMiddleware');
const { handleValidationErrors } = require('../middleware/validateMiddleware');

const router = express.Router();

// Must come before /:id routes so "mine" is not treated as an ObjectId
router.get('/mine', protect, getMyJoinRequests);

router.patch('/:id/respond', protect, respondToJoinRequest);
router.patch('/:id/remove', protect, removeAcceptedPlayer);
router.patch('/:id/cancel', protect, cancelMyJoinRequest);

router.patch(
  '/:id/attendance',
  protect,
  [
    body('attendance')
      .trim()
      .toLowerCase()
      .isIn(['attended', 'no-show'])
      .withMessage('Attendance must be "attended" or "no-show"'),
    handleValidationErrors,
  ],
  markAttendance
);

module.exports = router;
