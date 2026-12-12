import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { getErrorMessage } from '../services/api';
import GameCard from '../components/GameCard';
import { useAuth } from '../context/AuthContext';

const INITIAL_FILTERS = {
  sport: '',
  city: '',
  date: '',
  skillLevel: '',
  format: '',
  mode: '',
  openOnly: false,
};

function GamesListPage() {
  const { user } = useAuth();
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [games, setGames] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function fetchGames(activeFilters = filters) {
    setLoading(true);
    setError('');
    try {
      const params = {};
      if (activeFilters.sport) params.sport = activeFilters.sport;
      if (activeFilters.city) params.city = activeFilters.city;
      if (activeFilters.date) params.date = activeFilters.date;
      if (activeFilters.skillLevel) params.skillLevel = activeFilters.skillLevel;
      if (activeFilters.format) params.format = activeFilters.format;
      if (activeFilters.mode) params.mode = activeFilters.mode;
      if (activeFilters.openOnly) params.openOnly = 'true';

      const res = await api.get('/games', { params });
      setGames(res.data.games);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load games'));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchGames(INITIAL_FILTERS);
  }, []);

  function handleFilterChange(e) {
    const { name, value, type, checked } = e.target;
    setFilters((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }));
  }

  function handleApplyFilters(e) {
    e.preventDefault();
    fetchGames(filters);
  }

  function handleResetFilters() {
    setFilters(INITIAL_FILTERS);
    fetchGames(INITIAL_FILTERS);
  }

  return (
    <div>
      <section className="neo-hero">
        <div className="neo-hero-left">
          <span className="neo-hero-tag">OFFLINE SPORTS MEETUPS</span>
          <h1 className="neo-hero-title">PLAY PARTNER FINDER</h1>
          <p className="neo-hero-sub">
            Book online, show up in person. Find reliable Badminton &amp; Chess partners in your
            city.
          </p>
          <div className="actions-row">
            {user ? (
              <Link to="/create" className="btn btn-primary">
                + Create Game
              </Link>
            ) : (
              <>
                <Link to="/register" className="btn btn-primary">
                  Join Free &rarr;
                </Link>
                <Link to="/login" className="btn btn-secondary">
                  Login
                </Link>
              </>
            )}
          </div>
        </div>

        <div className="neo-hero-right">
          <div className="neo-rules-box">
            <div>
              const <strong>gameRules</strong> = &#123;
            </div>
            <div>&nbsp;&nbsp;sports: [&apos;badminton&apos;, &apos;chess&apos;],</div>
            <div>&nbsp;&nbsp;startPoints: 10,</div>
            <div>&nbsp;&nbsp;attended: &apos;+2 pts&apos;,</div>
            <div>&nbsp;&nbsp;noShow: &apos;-3 pts&apos;</div>
            <div>&#125;;</div>
          </div>
          <div className="badge badge-host">
            {games.length} upcoming game{games.length === 1 ? '' : 's'} available
          </div>
        </div>
      </section>

      <div className="neo-strip">
        <span>FILTER AVAILABLE GAMES</span>
        <span>SORTED BY SOONEST MATCH</span>
      </div>

      <form className="filters-bar" onSubmit={handleApplyFilters}>
        <div className="form-group">
          <label htmlFor="sport">Sport</label>
          <select id="sport" name="sport" value={filters.sport} onChange={handleFilterChange}>
            <option value="">All Sports</option>
            <option value="badminton">Badminton</option>
            <option value="chess">Chess</option>
          </select>
        </div>

        <div className="form-group">
          <label htmlFor="format">Format</label>
          <select id="format" name="format" value={filters.format} onChange={handleFilterChange}>
            <option value="">All Formats</option>
            <option value="singles">Badminton Singles</option>
            <option value="doubles">Badminton Doubles</option>
            <option value="1v1">Chess 1v1</option>
          </select>
        </div>

        <div className="form-group">
          <label htmlFor="city">City</label>
          <input
            id="city"
            name="city"
            type="text"
            placeholder="e.g. Vijayawada"
            value={filters.city}
            onChange={handleFilterChange}
          />
        </div>

        <div className="form-group">
          <label htmlFor="date">Date</label>
          <input
            id="date"
            name="date"
            type="date"
            value={filters.date}
            onChange={handleFilterChange}
          />
        </div>

        <div className="form-group">
          <label htmlFor="skillLevel">Skill Level</label>
          <select
            id="skillLevel"
            name="skillLevel"
            value={filters.skillLevel}
            onChange={handleFilterChange}
          >
            <option value="">All Levels</option>
            <option value="beginner">Beginner</option>
            <option value="intermediate">Intermediate</option>
            <option value="advanced">Advanced</option>
          </select>
        </div>

        <div className="form-group">
          <label htmlFor="mode">Mode</label>
          <select id="mode" name="mode" value={filters.mode} onChange={handleFilterChange}>
            <option value="">All Modes</option>
            <option value="in-person">In-Person</option>
          </select>
        </div>

        <div className="form-group">
          <label className="checkbox-label">
            <input
              type="checkbox"
              name="openOnly"
              checked={filters.openOnly}
              onChange={handleFilterChange}
            />
            Open spots only
          </label>
        </div>

        <div className="actions-row" style={{ marginTop: 0 }}>
          <button type="submit" className="btn btn-primary">
            Filter
          </button>
          <button type="button" className="btn btn-secondary" onClick={handleResetFilters}>
            Reset
          </button>
        </div>
      </form>

      {error && <div className="error-box">{error}</div>}

      {loading ? (
        <p className="info-text">Loading games...</p>
      ) : games.length === 0 ? (
        <div className="card">
          <p>No upcoming games found matching your filters.</p>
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

export default GamesListPage;
