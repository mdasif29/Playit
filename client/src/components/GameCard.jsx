import { Link } from 'react-router-dom';

export function formatPlayerCount(game) {
  if (game.hostPlaying) {
    return `${game.spotsFilled + 1} / ${game.spotsTotal + 1}`;
  }
  return `${game.spotsFilled} / ${game.spotsTotal}`;
}

export function formatDateTime(dateString) {
  return new Date(dateString).toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

function GameCard({ game }) {
  const isPast = new Date(game.dateTime) <= new Date();

  return (
    <div className="card game-card">
      <div className={`game-card-banner sport-${game.sport}`}>
        <div>
          <span className="badge badge-sport">{game.sport}</span>{' '}
          <span className="badge badge-neutral">{game.format}</span>{' '}
          <span className="badge badge-neutral">{game.mode}</span>
        </div>
        <span className={`badge badge-status-${game.status}`}>
          {isPast && game.status !== 'cancelled' ? 'past' : game.status}
        </span>
      </div>

      <div className="game-card-body">
        <div>
          {game.hostPlaying && (
            <div style={{ marginBottom: 8 }}>
              <span className="badge badge-host">Host is playing</span>
            </div>
          )}

          <h3 className="card-title">{game.title}</h3>

          <div className="card-meta">
            <p>
              <strong>When:</strong> {formatDateTime(game.dateTime)}
            </p>
            <p>
              <strong>Where:</strong> {game.venueName}, {game.city}
            </p>
            <p>
              <strong>Players:</strong> {formatPlayerCount(game)}{' '}
              <span className="muted">
                ({game.spotsTotal - game.spotsFilled} open spot
                {game.spotsTotal - game.spotsFilled === 1 ? '' : 's'} left)
              </span>
            </p>
            <p>
              <strong>Skill:</strong> {game.skillLevel} | <strong>Min Points:</strong>{' '}
              {game.minPoints}
            </p>
            {game.host && (
              <p>
                <strong>Host:</strong> {game.host.name}
              </p>
            )}
          </div>
        </div>

        <div className="actions-row">
          <Link to={`/games/${game._id}`} className="btn btn-primary">
            View Details &rarr;
          </Link>
        </div>
      </div>
    </div>
  );
}

export default GameCard;
