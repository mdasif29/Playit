import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { getErrorMessage } from '../services/api';
import { formatDateTime } from '../components/GameCard';

function MyRequestsPage() {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function loadMyRequests() {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/requests/mine');
      setRequests(res.data.requests || []);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load your join requests'));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadMyRequests();
  }, []);

  async function handleCancel(requestId) {
    setError('');
    try {
      await api.patch(`/requests/${requestId}/cancel`);
      await loadMyRequests();
    } catch (err) {
      setError(getErrorMessage(err, 'Could not cancel request'));
    }
  }

  return (
    <div>
      <div className="page-header banner-pink">
        <div>
          <h2>My Join Requests</h2>
          <p>Track pending, accepted, cancelled, and attended games.</p>
        </div>
        <Link to="/" className="btn btn-secondary">
          Browse Games
        </Link>
      </div>

      {error && <div className="error-box">{error}</div>}

      {loading ? (
        <p className="info-text">Loading your join requests...</p>
      ) : requests.length === 0 ? (
        <div className="card">
          <p>
            You haven&apos;t requested to join any games yet. <Link to="/">Browse games</Link>.
          </p>
        </div>
      ) : (
        requests.map((req) => {
          const game = req.game;
          const isPast = game ? new Date(game.dateTime) <= new Date() : false;
          const canCancel =
            game &&
            !isPast &&
            game.status !== 'cancelled' &&
            ['pending', 'accepted'].includes(req.status);

          return (
            <div key={req._id} className="card">
              <div className="card-header">
                <div>
                  <span className={`badge badge-status-${req.status}`}>{req.status}</span>{' '}
                  {req.attendance !== 'none' && (
                    <span className={`badge badge-status-${req.attendance}`}>
                      {req.attendance}
                    </span>
                  )}
                </div>
                {game && (
                  <span className={`badge badge-status-${game.status}`}>
                    Game: {isPast && game.status !== 'cancelled' ? 'past' : game.status}
                  </span>
                )}
              </div>

              {game ? (
                <div className="card-meta">
                  <h3 className="card-title">{game.title}</h3>
                  <p>
                    <strong>Sport:</strong> {game.sport} ({game.format})
                  </p>
                  <p>
                    <strong>When:</strong> {formatDateTime(game.dateTime)}
                  </p>
                  <p>
                    <strong>Where:</strong> {game.venueName}, {game.city}
                  </p>
                  <div className="actions-row">
                    <Link to={`/games/${game._id}`} className="btn btn-primary btn-sm">
                      View Game
                    </Link>
                    {canCancel && (
                      <button
                        type="button"
                        className="btn btn-danger btn-sm"
                        onClick={() => handleCancel(req._id)}
                      >
                        {req.status === 'accepted' ? 'Leave Game' : 'Cancel Request'}
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <p className="muted">Game no longer exists.</p>
              )}
            </div>
          );
        })
      )}
    </div>
  );
}

export default MyRequestsPage;
