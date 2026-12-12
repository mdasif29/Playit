const express = require('express');
const { body } = require('express-validator');
const {
  createGame,
  listGames,
  getGameById,
  updateGame,
  cancelGame,
  getMyHostedGames,
} = require('../controllers/gameController');
const {
  requestToJoin,
  getGameRequests,
} = require('../controllers/requestController');
const { protect } = require('../middleware/authMiddleware');
const { handleValidationErrors } = require('../middleware/validateMiddleware');

const router = express.Router();

router.get('/', listGames);

// Must be placed before /:id so "mine" is not treated as a game ObjectId
router.get('/mine/hosted', protect, getMyHostedGames);

router.post(
  '/',
  protect,
  [
    body('sport').trim().notEmpty().withMessage('Sport is required'),
    body('title').trim().notEmpty().withMessage('Title is required'),
    body('venueName').trim().notEmpty().withMessage('Venue name is required'),
    body('city').trim().notEmpty().withMessage('City is required'),
    body('dateTime').notEmpty().withMessage('Date and time are required'),
    body('skillLevel')
      .trim()
      .toLowerCase()
      .isIn(['beginner', 'intermediate', 'advanced'])
      .withMessage('Skill level must be beginner, intermediate, or advanced'),
    body('hostPlaying')
      .optional()
      .isBoolean()
      .withMessage('hostPlaying must be true or false'),
    body('minPoints')
      .optional()
      .isInt({ min: 0 })
      .withMessage('minPoints must be a non-negative integer'),
    body('chessTimeControl').optional().isString().trim(),
    body('description').optional().isString().trim(),
    handleValidationErrors,
  ],
  createGame
);

router.get('/:id', getGameById);

router.put(
  '/:id',
  protect,
  [
    body('title').optional().trim().notEmpty().withMessage('Title cannot be empty'),
    body('venueName').optional().trim().notEmpty().withMessage('Venue name cannot be empty'),
    body('city').optional().trim().notEmpty().withMessage('City cannot be empty'),
    body('skillLevel')
      .optional()
      .trim()
      .toLowerCase()
      .isIn(['beginner', 'intermediate', 'advanced'])
      .withMessage('Skill level must be beginner, intermediate, or advanced'),
    body('hostPlaying')
      .optional()
      .isBoolean()
      .withMessage('hostPlaying must be true or false'),
    body('minPoints')
      .optional()
      .isInt({ min: 0 })
      .withMessage('minPoints must be a non-negative integer'),
    handleValidationErrors,
  ],
  updateGame
);

router.patch('/:id/cancel', protect, cancelGame);
router.post('/:id/join', protect, requestToJoin);
router.get('/:id/requests', protect, getGameRequests);

module.exports = router;
