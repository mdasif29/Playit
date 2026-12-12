import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import api, { getErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { formatDateTime, formatPlayerCount } from '../components/GameCard';

function GameDetailsPage() {
  const { id } = useParams();
  const { user, refreshUser } = useAuth();
  const navigate = useNavigate();

  const [game, setGame] = useState(null);
  const [acceptedPlayers, setAcceptedPlayers] = useState([]);
  const [hostRequests, setHostRequests] = useState([]);
  const [myRequest, setMyRequest] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionMessage, setActionMessage] = useState('');

  async function loadDetails() {
    setLoading(true);
    setError('');
    try {
      const res = await api.get(`/games/${id}`);
      const loadedGame = res.data.game;
      setGame(loadedGame);
      setAcceptedPlayers(res.data.acceptedPlayers || []);

      if (user) {
        const isHostUser = loadedGame.host?._id === user._id;
        if (isHostUser) {
          const reqRes = await api.get(`/games/${id}/requests`);
          setHostRequests(reqRes.data.requests || []);
          setMyRequest(null);
        } else {
          const mineRes = await api.get('/requests/mine');
          const found = (mineRes.data.requests || []).find(
            (r) => r.game && r.game._id === loadedGame._id
          );
          setMyRequest(found || null);
          setHostRequests([]);
        }
      }
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load game details'));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadDetails();
  }, [id, user?._id]);

  async function handleJoin() {
    setError('');
    setActionMessage('');
    try {
      await api.post(`/games/${id}/join`);
      setActionMessage('Join request sent.');
      await loadDetails();
    } catch (err) {
      setError(getErrorMessage(err, 'Could not send join request'));
    }
  }

  async function handleCancelMyRequest() {
    if (!myRequest) return;
    setError('');
    setActionMessage('');
    try {
      await api.patch(`/requests/${myRequest._id}/cancel`);
      setActionMessage('Join request cancelled.');
      await loadDetails();
    } catch (err) {
      setError(getErrorMessage(err, 'Could not cancel request'));
    }
  }

  async function handleRespond(requestId, action) {
    setError('');
    setActionMessage('');
    try {
      await api.patch(`/requests/${requestId}/respond`, { action });
      setActionMessage(`Request ${action}ed.`);
      await loadDetails();
    } catch (err) {
      setError(getErrorMessage(err, 'Could not update request'));
    }
  }

  async function handleRemovePlayer(requestId) {
    setError('');
    setActionMessage('');
    try {
      await api.patch(`/requests/${requestId}/remove`);
      setActionMessage('Player removed from game.');
      await loadDetails();
    } catch (err) {
      setError(getErrorMessage(err, 'Could not remove player'));
    }
  }

  async function handleMarkAttendance(requestId, attendance) {
    setError('');
    setActionMessage('');
    try {
      await api.patch(`/requests/${requestId}/attendance`, { attendance });
      setActionMessage(`Marked as ${attendance}.`);
      await loadDetails();
      await refreshUser();
    } catch (err) {
      setError(getErrorMessage(err, 'Could not mark attendance'));
    }
  }

  async function handleCancelGame() {
    setError('');
    setActionMessage('');
    try {
      await api.patch(`/games/${id}/cancel`);
      setActionMessage('Game cancelled.');
      await loadDetails();
    } catch (err) {
      setError(getErrorMessage(err, 'Could not cancel game'));
    }
  }

  if (loading) return <p className="info-text">Loading game details...</p>;
  if (!game) return <div className="error-box">{error || 'Game not found'}</div>;

  const isHost = user && game.host?._id === user._id;
  const isPast = new Date(game.dateTime) <= new Date();
  const isCancelled = game.status === 'cancelled';

  const canSendJoin =
    user &&
    !isHost &&
    !isPast &&
    !isCancelled &&
    game.status === 'open' &&
    (!myRequest || myRequest.status === 'cancelled');

  return (
    <div>
      <button type="button" className="btn btn-secondary btn-sm" onClick={() => navigate(-1)}>
        &larr; Back
      </button>

      {error && <div className="error-box" style={{ marginTop: 12 }}>{error}</div>}
      {actionMessage && (
        <div className="success-box" style={{ marginTop: 12 }}>
          {actionMessage}
        </div>
      )}

      <div className="card game-card" style={{ marginTop: 14, marginBottom: 18 }}>
        <div className={`game-card-banner sport-${game.sport}`}>
          <div>
            <span className="badge badge-sport">{game.sport}</span>{' '}
            <span className="badge badge-neutral">{game.format}</span>{' '}
            <span className="badge badge-neutral">{game.mode}</span>
            {game.hostPlaying && <span className="badge badge-host">Host is playing</span>}
          </div>
          <span className={`badge badge-status-${game.status}`}>
            {isPast && !isCancelled ? 'past' : game.status}
          </span>
        </div>

        <div className="game-card-body">
          <h2>{game.title}</h2>

        <div className="card-meta">
          <p>
            <strong>Host:</strong> {game.host?.name} ({game.host?.points} pts)
          </p>
          <p>
            <strong>Host Role in Game:</strong>{' '}
            {game.hostPlaying
              ? 'Host is playing (occupies 1 player place)'
              : 'Host is organizing only'}
          </p>
          <p>
            <strong>Date &amp; Time:</strong> {formatDateTime(game.dateTime)}
          </p>
          <p>
            <strong>Location:</strong> {game.venueName}, {game.city}
          </p>
          <p>
            <strong>Players:</strong> {formatPlayerCount(game)} ({game.spotsTotal - game.spotsFilled}{' '}
            open spot{game.spotsTotal - game.spotsFilled === 1 ? '' : 's'} remaining for joiners)
          </p>
          <p>
            <strong>Skill Level:</strong> {game.skillLevel}
          </p>
          <p>
            <strong>Minimum Points to Join:</strong> {game.minPoints}
          </p>
          {game.sport === 'chess' && game.chessTimeControl && (
            <p>
              <strong>Chess Time Control:</strong> {game.chessTimeControl}
            </p>
          )}
          {game.sport === 'chess' && game.host?.chessUsername && (
            <p>
              <strong>Host Chess Username:</strong> {game.host.chessUsername}
            </p>
          )}
          {game.description && (
            <p>
              <strong>Description:</strong> {game.description}
            </p>
          )}
        </div>

        {isHost && !isPast && !isCancelled && (
          <div className="actions-row">
            <Link to={`/games/${game._id}/edit`} className="btn btn-secondary">
              Edit Game
            </Link>
            <button type="button" className="btn btn-danger" onClick={handleCancelGame}>
              Cancel Game
            </button>
          </div>
        )}

        {!user && !isPast && !isCancelled && (
          <p className="muted" style={{ marginTop: 12 }}>
            <Link to="/login">Log in</Link> to request to join this game.
          </p>
        )}

        {user && !isHost && (
          <div className="actions-row">
            {myRequest && (
              <span className={`badge badge-status-${myRequest.status}`}>
                Your request: {myRequest.status}
              </span>
            )}

            {canSendJoin && (
              <button
                type="button"
                className="btn btn-primary"
                disabled={user.points < game.minPoints}
                onClick={handleJoin}
              >
                {myRequest?.status === 'cancelled' ? 'Request to Join Again' : 'Request to Join'}
              </button>
            )}

            {canSendJoin && user.points < game.minPoints && (
              <span className="muted">
                You need {game.minPoints} points to join (you have {user.points}).
              </span>
            )}

            {myRequest &&
              ['pending', 'accepted'].includes(myRequest.status) &&
              !isPast &&
              !isCancelled && (
                <button
                  type="button"
                  className="btn btn-danger"
                  onClick={handleCancelMyRequest}
                >
                  {myRequest.status === 'accepted' ? 'Leave Game' : 'Cancel Request'}
                </button>
              )}
          </div>
        )}
        </div>
      </div>

      <div className="card form-card-shell" style={{ marginBottom: 18 }}>
        <div className="form-card-banner banner-yellow">
          <h3>Confirmed Players</h3>
          <span className="badge badge-neutral">{formatPlayerCount(game)}</span>
        </div>
        <div className="form-card-body">
          {game.hostPlaying && (
            <p>
              <strong>{game.host?.name}</strong> (Host — Playing)
            </p>
          )}
          {acceptedPlayers.length === 0 ? (
            <p className="muted">No joined players accepted yet.</p>
          ) : (
            acceptedPlayers.map((entry) => (
              <p key={entry.requestId}>
                <strong>{entry.user?.name}</strong> ({entry.user?.points} pts)
                {game.sport === 'chess' && entry.user?.chessUsername
                  ? ` — Chess: ${entry.user.chessUsername}`
                  : ''}
              </p>
            ))
          )}
        </div>
      </div>

      {isHost && (
        <div className="card form-card-shell">
          <div className="form-card-banner banner-purple">
            <h3>Manage Join Requests &amp; Attendance</h3>
            <span className="badge badge-host">HOST CONTROLS</span>
          </div>
          <div className="form-card-body">
            {hostRequests.length === 0 ? (
            <p className="muted">No join requests yet.</p>
          ) : (
            hostRequests.map((req) => (
              <div key={req._id} className="request-row">
                <div>
                  <strong>{req.user?.name}</strong> ({req.user?.city}) —{' '}
                  <strong>{req.user?.points} pts</strong>
                  {game.sport === 'chess' && req.user?.chessUsername && (
                    <span className="muted"> | Chess: {req.user.chessUsername}</span>
                  )}
                  <div style={{ marginTop: 4 }}>
                    <span className={`badge badge-status-${req.status}`}>{req.status}</span>{' '}
                    {req.attendance !== 'none' && (
                      <span className={`badge badge-status-${req.attendance}`}>
                        {req.attendance}
                      </span>
                    )}
                  </div>
                </div>

                <div className="actions-row" style={{ marginTop: 0 }}>
                  {req.status === 'pending' && !isPast && !isCancelled && (
                    <>
                      <button
                        type="button"
                        className="btn btn-success btn-sm"
                        disabled={game.status === 'full'}
                        onClick={() => handleRespond(req._id, 'accept')}
                      >
                        Accept
                      </button>
                      <button
                        type="button"
                        className="btn btn-danger btn-sm"
                        onClick={() => handleRespond(req._id, 'reject')}
                      >
                        Reject
                      </button>
                    </>
                  )}

                  {req.status === 'accepted' && !isPast && !isCancelled && (
                    <button
                      type="button"
                      className="btn btn-danger btn-sm"
                      onClick={() => handleRemovePlayer(req._id)}
                    >
                      Remove Player
                    </button>
                  )}

                  {req.status === 'accepted' &&
                    isPast &&
                    !isCancelled &&
                    req.attendance === 'none' && (
                      <>
                        <button
                          type="button"
                          className="btn btn-success btn-sm"
                          onClick={() => handleMarkAttendance(req._id, 'attended')}
                        >
                          Attended (+2)
                        </button>
                        <button
                          type="button"
                          className="btn btn-danger btn-sm"
                          onClick={() => handleMarkAttendance(req._id, 'no-show')}
                        >
                          No-Show (-3)
                        </button>
                      </>
                    )}
                </div>
              </div>
            ))
          )}
          </div>
        </div>
      )}
    </div>
  );
}

export default GameDetailsPage;
