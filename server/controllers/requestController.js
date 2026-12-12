const Game = require('../models/Game');
const JoinRequest = require('../models/JoinRequest');
const User = require('../models/User');
const AppError = require('../utils/AppError');

async function decrementGameSpot(gameId) {
  return Game.findOneAndUpdate(
    { _id: gameId, spotsFilled: { $gt: 0 } },
    [
      {
        $set: {
          spotsFilled: { $subtract: ['$spotsFilled', 1] },
          status: {
            $cond: [{ $eq: ['$status', 'full'] }, 'open', '$status'],
          },
        },
      },
    ],
    { new: true }
  );
}

async function requestToJoin(req, res, next) {
  try {
    const game = await Game.findById(req.params.id);
    if (!game) {
      return next(new AppError('Game not found', 404));
    }

    if (game.host.toString() === req.user._id.toString()) {
      return next(new AppError('Host cannot join their own game', 400));
    }

    if (game.status === 'cancelled') {
      return next(new AppError('Cannot join a cancelled game', 400));
    }

    if (game.dateTime <= new Date()) {
      return next(new AppError('Cannot join a past game', 400));
    }

    if (game.status === 'full' || game.spotsFilled >= game.spotsTotal) {
      return next(new AppError('This game is already full', 400));
    }

    if (req.user.points < game.minPoints) {
      return next(
        new AppError(
          `You need at least ${game.minPoints} points to join this game`,
          403
        )
      );
    }

    const existingRequest = await JoinRequest.findOne({
      game: game._id,
      user: req.user._id,
    });

    if (existingRequest) {
      if (existingRequest.status === 'pending' || existingRequest.status === 'accepted') {
        return next(new AppError('You have already requested or joined this game', 409));
      }

      if (existingRequest.status === 'rejected' || existingRequest.status === 'removed') {
        return next(
          new AppError('You cannot rejoin a game after being rejected or removed', 403)
        );
      }

      // Players who previously cancelled are allowed to request again
      if (existingRequest.status === 'cancelled') {
        const reopened = await JoinRequest.findOneAndUpdate(
          { _id: existingRequest._id, status: 'cancelled' },
          { $set: { status: 'pending', attendance: 'none' } },
          { new: true }
        );

        return res.status(201).json({
          success: true,
          joinRequest: reopened,
        });
      }
    }

    const joinRequest = await JoinRequest.create({
      game: game._id,
      user: req.user._id,
      status: 'pending',
      attendance: 'none',
    });

    res.status(201).json({
      success: true,
      joinRequest,
    });
  } catch (error) {
    next(error);
  }
}

async function getGameRequests(req, res, next) {
  try {
    const game = await Game.findById(req.params.id);
    if (!game) {
      return next(new AppError('Game not found', 404));
    }

    if (game.host.toString() !== req.user._id.toString()) {
      return next(new AppError('Only the host can view join requests for this game', 403));
    }

    const requests = await JoinRequest.find({ game: game._id })
      .populate('user', 'name city points chessUsername')
      .sort({ createdAt: 1 });

    res.status(200).json({
      success: true,
      count: requests.length,
      requests,
    });
  } catch (error) {
    next(error);
  }
}

async function respondToJoinRequest(req, res, next) {
  try {
    const rawDecision = (req.body.action || req.body.status || '').toLowerCase().trim();
    const isAccept = rawDecision === 'accept' || rawDecision === 'accepted';
    const isReject = rawDecision === 'reject' || rawDecision === 'rejected';

    if (!isAccept && !isReject) {
      return next(
        new AppError('Please provide action as "accept" or "reject"', 400)
      );
    }

    const joinRequest = await JoinRequest.findById(req.params.id);
    if (!joinRequest) {
      return next(new AppError('Join request not found', 404));
    }

    const game = await Game.findById(joinRequest.game);
    if (!game) {
      return next(new AppError('Game not found', 404));
    }

    if (game.host.toString() !== req.user._id.toString()) {
      return next(new AppError('Only the host can respond to join requests', 403));
    }

    if (game.status === 'cancelled') {
      return next(new AppError('Cannot respond to requests for a cancelled game', 400));
    }

    if (game.dateTime <= new Date()) {
      return next(new AppError('Cannot respond to requests for a past game', 400));
    }

    if (joinRequest.status !== 'pending') {
      return next(new AppError('Only pending join requests can be responded to', 400));
    }

    if (isReject) {
      const rejected = await JoinRequest.findOneAndUpdate(
        { _id: joinRequest._id, status: 'pending' },
        { $set: { status: 'rejected' } },
        { new: true }
      ).populate('user', 'name city points chessUsername');

      if (!rejected) {
        return next(new AppError('Join request is no longer pending', 409));
      }

      return res.status(200).json({
        success: true,
        joinRequest: rejected,
      });
    }

    // Atomically reserve a spot only if spotsFilled < spotsTotal and the game is still open
    const updatedGame = await Game.findOneAndUpdate(
      {
        _id: game._id,
        status: 'open',
        dateTime: { $gt: new Date() },
        $expr: { $lt: ['$spotsFilled', '$spotsTotal'] },
      },
      [
        {
          $set: {
            spotsFilled: { $add: ['$spotsFilled', 1] },
            status: {
              $cond: [
                { $eq: [{ $add: ['$spotsFilled', 1] }, '$spotsTotal'] },
                'full',
                'open',
              ],
            },
          },
        },
      ],
      { new: true }
    );

    if (!updatedGame) {
      return next(new AppError('No available spots left in this game', 409));
    }

    // Atomically mark the request accepted; roll back the spot if the request changed concurrently
    const acceptedRequest = await JoinRequest.findOneAndUpdate(
      { _id: joinRequest._id, status: 'pending' },
      { $set: { status: 'accepted' } },
      { new: true }
    ).populate('user', 'name city points chessUsername');

    if (!acceptedRequest) {
      await decrementGameSpot(game._id);
      return next(new AppError('Join request is no longer pending', 409));
    }

    res.status(200).json({
      success: true,
      joinRequest: acceptedRequest,
      game: updatedGame,
    });
  } catch (error) {
    next(error);
  }
}

async function removeAcceptedPlayer(req, res, next) {
  try {
    const joinRequest = await JoinRequest.findById(req.params.id);
    if (!joinRequest) {
      return next(new AppError('Join request not found', 404));
    }

    const game = await Game.findById(joinRequest.game);
    if (!game) {
      return next(new AppError('Game not found', 404));
    }

    if (game.host.toString() !== req.user._id.toString()) {
      return next(new AppError('Only the host can remove players from this game', 403));
    }

    if (game.status === 'cancelled') {
      return next(new AppError('Cannot remove players from a cancelled game', 400));
    }

    if (game.dateTime <= new Date()) {
      return next(new AppError('Cannot remove players after the game has passed', 400));
    }

    const removedRequest = await JoinRequest.findOneAndUpdate(
      { _id: joinRequest._id, status: 'accepted' },
      { $set: { status: 'removed' } },
      { new: true }
    ).populate('user', 'name city points chessUsername');

    if (!removedRequest) {
      return next(new AppError('Only accepted players can be removed', 400));
    }

    const updatedGame = await decrementGameSpot(game._id);

    res.status(200).json({
      success: true,
      joinRequest: removedRequest,
      game: updatedGame,
    });
  } catch (error) {
    next(error);
  }
}

async function cancelMyJoinRequest(req, res, next) {
  try {
    const joinRequest = await JoinRequest.findById(req.params.id);
    if (!joinRequest) {
      return next(new AppError('Join request not found', 404));
    }

    if (joinRequest.user.toString() !== req.user._id.toString()) {
      return next(new AppError('You can only cancel your own join request', 403));
    }

    const game = await Game.findById(joinRequest.game);
    if (!game) {
      return next(new AppError('Game not found', 404));
    }

    if (game.dateTime <= new Date()) {
      return next(new AppError('Cannot cancel after the game date and time has passed', 400));
    }

    // Read previous state atomically so we only decrement spotsFilled if it was accepted
    const previousRequest = await JoinRequest.findOneAndUpdate(
      { _id: joinRequest._id, status: { $in: ['pending', 'accepted'] } },
      { $set: { status: 'cancelled' } },
      { new: false }
    );

    if (!previousRequest) {
      return next(new AppError('Only pending or accepted requests can be cancelled', 400));
    }

    let updatedGame = game;
    if (previousRequest.status === 'accepted') {
      updatedGame = await decrementGameSpot(game._id);
    }

    const latestRequest = await JoinRequest.findById(joinRequest._id);

    res.status(200).json({
      success: true,
      joinRequest: latestRequest,
      game: updatedGame,
    });
  } catch (error) {
    next(error);
  }
}

async function getMyJoinRequests(req, res, next) {
  try {
    const requests = await JoinRequest.find({ user: req.user._id })
      .populate({
        path: 'game',
        populate: {
          path: 'host',
          select: 'name city points chessUsername',
        },
      })
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: requests.length,
      requests,
    });
  } catch (error) {
    next(error);
  }
}

async function markAttendance(req, res, next) {
  try {
    const attendance = (req.body.attendance || '').toLowerCase().trim();
    if (!['attended', 'no-show'].includes(attendance)) {
      return next(new AppError('Attendance must be "attended" or "no-show"', 400));
    }

    const joinRequest = await JoinRequest.findById(req.params.id);
    if (!joinRequest) {
      return next(new AppError('Join request not found', 404));
    }

    const game = await Game.findById(joinRequest.game);
    if (!game) {
      return next(new AppError('Game not found', 404));
    }

    if (game.host.toString() !== req.user._id.toString()) {
      return next(new AppError('Only the host can mark attendance for this game', 403));
    }

    if (game.status === 'cancelled') {
      return next(new AppError('Cannot mark attendance for a cancelled game', 400));
    }

    if (game.dateTime > new Date()) {
      return next(new AppError('Attendance can only be marked after the game time', 400));
    }

    // Host can never earn or lose points for their own game
    if (joinRequest.user.toString() === game.host.toString()) {
      return next(new AppError('Host cannot receive attendance points for their own game', 400));
    }

    // Conditional update guarantees attendance can only be marked once (when still "none")
    const updatedRequest = await JoinRequest.findOneAndUpdate(
      {
        _id: joinRequest._id,
        status: 'accepted',
        attendance: 'none',
      },
      { $set: { attendance } },
      { new: true }
    ).populate('user', 'name city points chessUsername');

    if (!updatedRequest) {
      if (joinRequest.status !== 'accepted') {
        return next(new AppError('Attendance can only be marked for accepted players', 400));
      }
      return next(new AppError('Attendance has already been marked for this player', 409));
    }

    const pointsDelta = attendance === 'attended' ? 2 : -3;

    const updatedUser = await User.findByIdAndUpdate(
      joinRequest.user,
      [
        {
          $set: {
            points: {
              $max: [0, { $add: ['$points', pointsDelta] }],
            },
          },
        },
      ],
      { new: true }
    );

    res.status(200).json({
      success: true,
      joinRequest: updatedRequest,
      playerPoints: updatedUser ? updatedUser.points : undefined,
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  requestToJoin,
  getGameRequests,
  respondToJoinRequest,
  removeAcceptedPlayer,
  cancelMyJoinRequest,
  getMyJoinRequests,
  markAttendance,
};
