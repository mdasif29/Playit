const Game = require('../models/Game');
const JoinRequest = require('../models/JoinRequest');
const AppError = require('../utils/AppError');
const {
  getSportConfig,
  isValidSportFormat,
  isValidSportMode,
  calculateSpotsTotal,
} = require('../config/sports');

function escapeRegex(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

async function createGame(req, res, next) {
  try {
    if (req.body.spotsTotal !== undefined) {
      return next(
        new AppError('spotsTotal is calculated by the server and cannot be provided', 400)
      );
    }

    const {
      sport,
      title,
      format,
      mode,
      hostPlaying,
      venueName,
      city,
      dateTime,
      skillLevel,
      minPoints,
      chessTimeControl,
      description,
    } = req.body;

    const normalizedSport = sport.toLowerCase().trim();
    const sportConfig = getSportConfig(normalizedSport);
    if (!sportConfig) {
      return next(new AppError(`Unsupported sport: ${sport}`, 400));
    }

    const resolvedFormat = (format || sportConfig.defaultFormat || '').toLowerCase().trim();
    if (!isValidSportFormat(normalizedSport, resolvedFormat)) {
      return next(
        new AppError(`Invalid format "${format}" for sport "${normalizedSport}"`, 400)
      );
    }

    const resolvedMode = (mode || sportConfig.defaultMode || 'in-person').toLowerCase().trim();
    if (!isValidSportMode(normalizedSport, resolvedMode)) {
      return next(
        new AppError(`Mode "${resolvedMode}" is not supported for "${normalizedSport}"`, 400)
      );
    }

    const parsedDate = new Date(dateTime);
    if (Number.isNaN(parsedDate.getTime()) || parsedDate <= new Date()) {
      return next(new AppError('Game date and time must be in the future', 400));
    }

    const isHostPlaying = hostPlaying === true || hostPlaying === 'true';
    const spotsTotal = calculateSpotsTotal(normalizedSport, resolvedFormat, isHostPlaying);

    const game = await Game.create({
      host: req.user._id,
      sport: normalizedSport,
      title: title.trim(),
      format: resolvedFormat,
      mode: resolvedMode,
      hostPlaying: isHostPlaying,
      venueName: venueName.trim(),
      city: city.trim(),
      dateTime: parsedDate,
      spotsTotal,
      spotsFilled: 0,
      skillLevel: skillLevel.toLowerCase().trim(),
      minPoints: minPoints !== undefined ? Number(minPoints) : 0,
      chessTimeControl:
        normalizedSport === 'chess' && chessTimeControl ? chessTimeControl.trim() : '',
      description: description ? description.trim() : '',
      status: 'open',
    });

    await game.populate('host', 'name city points chessUsername');

    res.status(201).json({
      success: true,
      game,
    });
  } catch (error) {
    next(error);
  }
}

async function listGames(req, res, next) {
  try {
    const { sport, city, date, skillLevel, format, mode, openOnly } = req.query;

    const filter = {
      dateTime: { $gt: new Date() },
      status: { $ne: 'cancelled' },
    };

    if (sport) {
      filter.sport = sport.toLowerCase().trim();
    }
    if (city) {
      filter.city = new RegExp(escapeRegex(city.trim()), 'i');
    }
    if (skillLevel) {
      filter.skillLevel = skillLevel.toLowerCase().trim();
    }
    if (format) {
      filter.format = format.toLowerCase().trim();
    }
    if (mode) {
      filter.mode = mode.toLowerCase().trim();
    }
    if (openOnly === 'true') {
      filter.status = 'open';
    }

    if (date) {
      const startOfDay = new Date(`${date}T00:00:00.000Z`);
      const endOfDay = new Date(`${date}T23:59:59.999Z`);
      if (Number.isNaN(startOfDay.getTime())) {
        return next(new AppError('Invalid date filter. Use YYYY-MM-DD format.', 400));
      }
      const now = new Date();
      // Keep future-only constraint while narrowing to the requested date
      filter.dateTime = {
        $gte: startOfDay > now ? startOfDay : now,
        $lte: endOfDay,
      };
    }

    const games = await Game.find(filter)
      .populate('host', 'name city points chessUsername')
      .sort({ dateTime: 1 });

    res.status(200).json({
      success: true,
      count: games.length,
      games,
    });
  } catch (error) {
    next(error);
  }
}

async function getGameById(req, res, next) {
  try {
    const game = await Game.findById(req.params.id).populate(
      'host',
      'name city points chessUsername'
    );

    if (!game) {
      return next(new AppError('Game not found', 404));
    }

    const acceptedRequests = await JoinRequest.find({
      game: game._id,
      status: 'accepted',
    })
      .populate('user', 'name city points chessUsername')
      .sort({ createdAt: 1 });

    res.status(200).json({
      success: true,
      game,
      acceptedPlayers: acceptedRequests.map((r) => ({
        requestId: r._id,
        user: r.user,
        attendance: r.attendance,
      })),
    });
  } catch (error) {
    next(error);
  }
}

async function updateGame(req, res, next) {
  try {
    if (req.body.spotsTotal !== undefined) {
      return next(
        new AppError('spotsTotal is calculated by the server and cannot be provided', 400)
      );
    }

    const game = await Game.findById(req.params.id);
    if (!game) {
      return next(new AppError('Game not found', 404));
    }

    if (game.host.toString() !== req.user._id.toString()) {
      return next(new AppError('Only the host can edit this game', 403));
    }

    if (game.status === 'cancelled') {
      return next(new AppError('Cannot edit a cancelled game', 400));
    }

    if (game.dateTime <= new Date()) {
      return next(new AppError('Cannot edit a game that has already started or passed', 400));
    }

    const nextSport =
      req.body.sport !== undefined ? req.body.sport.toLowerCase().trim() : game.sport;
    const nextFormat =
      req.body.format !== undefined ? req.body.format.toLowerCase().trim() : game.format;
    const nextHostPlaying =
      req.body.hostPlaying !== undefined
        ? req.body.hostPlaying === true || req.body.hostPlaying === 'true'
        : game.hostPlaying;
    const nextMode =
      req.body.mode !== undefined ? req.body.mode.toLowerCase().trim() : game.mode;

    if (!isValidSportFormat(nextSport, nextFormat)) {
      return next(
        new AppError(`Invalid format "${nextFormat}" for sport "${nextSport}"`, 400)
      );
    }

    if (!isValidSportMode(nextSport, nextMode)) {
      return next(new AppError(`Mode "${nextMode}" is not supported for "${nextSport}"`, 400));
    }

    const hasAcceptedPlayers =
      game.spotsFilled > 0 ||
      Boolean(await JoinRequest.exists({ game: game._id, status: 'accepted' }));

    if (hasAcceptedPlayers) {
      const sportChanged = nextSport !== game.sport;
      const formatChanged = nextFormat !== game.format;
      const hostPlayingChanged = nextHostPlaying !== game.hostPlaying;

      if (sportChanged || formatChanged || hostPlayingChanged) {
        return next(
          new AppError(
            'Cannot change sport, format, or hostPlaying after at least one join request has been accepted',
            400
          )
        );
      }
    }

    const newSpotsTotal = calculateSpotsTotal(nextSport, nextFormat, nextHostPlaying);
    if (newSpotsTotal < game.spotsFilled) {
      return next(
        new AppError(
          'Cannot reduce game capacity below the number of currently accepted players',
          400
        )
      );
    }

    if (req.body.dateTime !== undefined) {
      const parsedDate = new Date(req.body.dateTime);
      if (Number.isNaN(parsedDate.getTime()) || parsedDate <= new Date()) {
        return next(new AppError('Game date and time must be in the future', 400));
      }
      game.dateTime = parsedDate;
    }

    if (req.body.title !== undefined) game.title = req.body.title.trim();
    if (req.body.venueName !== undefined) game.venueName = req.body.venueName.trim();
    if (req.body.city !== undefined) game.city = req.body.city.trim();
    if (req.body.skillLevel !== undefined) {
      game.skillLevel = req.body.skillLevel.toLowerCase().trim();
    }
    if (req.body.minPoints !== undefined) game.minPoints = Number(req.body.minPoints);
    if (req.body.description !== undefined) game.description = req.body.description.trim();
    if (req.body.chessTimeControl !== undefined) {
      game.chessTimeControl = nextSport === 'chess' ? req.body.chessTimeControl.trim() : '';
    } else if (nextSport !== 'chess') {
      game.chessTimeControl = '';
    }

    game.sport = nextSport;
    game.format = nextFormat;
    game.mode = nextMode;
    game.hostPlaying = nextHostPlaying;
    game.spotsTotal = newSpotsTotal;
    game.status = game.spotsFilled >= newSpotsTotal ? 'full' : 'open';

    await game.save();
    await game.populate('host', 'name city points chessUsername');

    res.status(200).json({
      success: true,
      game,
    });
  } catch (error) {
    next(error);
  }
}

async function cancelGame(req, res, next) {
  try {
    const game = await Game.findById(req.params.id);
    if (!game) {
      return next(new AppError('Game not found', 404));
    }

    if (game.host.toString() !== req.user._id.toString()) {
      return next(new AppError('Only the host can cancel this game', 403));
    }

    if (game.status === 'cancelled') {
      return next(new AppError('Game is already cancelled', 400));
    }

    if (game.dateTime <= new Date()) {
      return next(new AppError('Cannot cancel a game that has already passed', 400));
    }

    game.status = 'cancelled';
    await game.save();

    // Cancel only pending requests; leave accepted players and historical attendance intact
    await JoinRequest.updateMany(
      { game: game._id, status: 'pending' },
      { $set: { status: 'cancelled' } }
    );

    res.status(200).json({
      success: true,
      message: 'Game cancelled successfully',
      game,
    });
  } catch (error) {
    next(error);
  }
}

async function getMyHostedGames(req, res, next) {
  try {
    const games = await Game.find({ host: req.user._id })
      .populate('host', 'name city points chessUsername')
      .sort({ dateTime: -1 });

    res.status(200).json({
      success: true,
      count: games.length,
      games,
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  createGame,
  listGames,
  getGameById,
  updateGame,
  cancelGame,
  getMyHostedGames,
};
