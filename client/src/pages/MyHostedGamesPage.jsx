import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { getErrorMessage } from '../services/api';
import GameCard from '../components/GameCard';

function MyHostedGamesPage() {
  const [games, setGames] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    async function loadHosted() {
      try {
        const res = await api.get('/games/mine/hosted');
        setGames(res.data.games || []);
      } catch (err) {
        setError(getErrorMessage(err, 'Failed to load hosted games'));
      } finally {
        setLoading(false);
      }
    }
    loadHosted();
  }, []);

  return (
    <div>
      <div className="page-header banner-lime">
        <div>
          <h2>My Hosted Games</h2>
          <p>
            Open a game to accept/reject requests, remove players, or mark attendance after the
            game time.
          </p>
        </div>
        <Link to="/create" className="btn btn-purple">
          + Create Game
        </Link>
      </div>

      {error && <div className="error-box">{error}</div>}

      {loading ? (
        <p className="info-text">Loading your hosted games...</p>
      ) : games.length === 0 ? (
        <div className="card">
          <p>You haven&apos;t created any games yet.</p>
        </div>
      ) : (
        <div className="grid">
          {games.map((game) => (
            <GameCard key={game._id} game={game} />
          ))}
        </div>
      )}
    </div>
  );
}

export default MyHostedGamesPage;
