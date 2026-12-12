import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import api, { getErrorMessage } from '../services/api';

function toLocalDateTimeInput(isoString) {
  const date = new Date(isoString);
  const offsetMs = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - offsetMs).toISOString().slice(0, 16);
}

function EditGamePage() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [formData, setFormData] = useState(null);
  const [spotsFilled, setSpotsFilled] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    async function loadGame() {
      try {
        const res = await api.get(`/games/${id}`);
        const g = res.data.game;
        setSpotsFilled(g.spotsFilled);
        setFormData({
          sport: g.sport,
          format: g.format,
          mode: g.mode,
          title: g.title,
          hostPlaying: g.hostPlaying,
          venueName: g.venueName,
          city: g.city,
          dateTime: toLocalDateTimeInput(g.dateTime),
          skillLevel: g.skillLevel,
          minPoints: g.minPoints,
          chessTimeControl: g.chessTimeControl || '',
          description: g.description || '',
        });
      } catch (err) {
        setError(getErrorMessage(err, 'Failed to load game'));
      } finally {
        setLoading(false);
      }
    }
    loadGame();
  }, [id]);

  function handleSportChange(e) {
    const newSport = e.target.value;
    setFormData((prev) => ({
      ...prev,
      sport: newSport,
      format: newSport === 'chess' ? '1v1' : 'singles',
      chessTimeControl: newSport === 'chess' ? prev.chessTimeControl : '',
    }));
  }

  function handleChange(e) {
    const { name, value, type, checked } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      const payload = {
        ...formData,
        dateTime: new Date(formData.dateTime).toISOString(),
        minPoints: Number(formData.minPoints) || 0,
      };
      await api.put(`/games/${id}`, payload);
      navigate(`/games/${id}`);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to update game'));
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) return <p className="info-text">Loading game...</p>;
  if (!formData) return <div className="error-box">{error || 'Game not found'}</div>;

  const isLocked = spotsFilled > 0;

  return (
    <div className="form-card form-card-shell">
      <div className="form-card-banner banner-yellow">
        <h2>Edit Game</h2>
        <span className="badge badge-neutral">HOST ONLY</span>
      </div>
      <div className="form-card-body">
        {isLocked && (
          <p className="muted">
            Sport, format, and host playing option are locked because at least one player has
            already been accepted.
          </p>
        )}
        {error && <div className="error-box">{error}</div>}

        <form onSubmit={handleSubmit}>
        <div className="form-group">
          <label htmlFor="sport">Sport</label>
          <select
            id="sport"
            name="sport"
            value={formData.sport}
            onChange={handleSportChange}
            disabled={isLocked}
          >
            <option value="badminton">Badminton</option>
            <option value="chess">Chess</option>
          </select>
        </div>

        <div className="form-group">
          <label htmlFor="format">Format</label>
          <select
            id="format"
            name="format"
            value={formData.format}
            onChange={handleChange}
            disabled={isLocked}
          >
            {formData.sport === 'badminton' ? (
              <>
                <option value="singles">Singles</option>
                <option value="doubles">Doubles</option>
              </>
            ) : (
              <option value="1v1">1 vs 1</option>
            )}
          </select>
        </div>

        <div className="form-group">
          <label className="checkbox-label">
            <input
              type="checkbox"
              name="hostPlaying"
              checked={formData.hostPlaying}
              onChange={handleChange}
              disabled={isLocked}
            />
            I will also play in this game
          </label>
        </div>

        <div className="form-group">
          <label htmlFor="title">Game Title</label>
          <input
            id="title"
            name="title"
            type="text"
            value={formData.title}
            onChange={handleChange}
            required
          />
        </div>

        <div className="form-group">
          <label htmlFor="venueName">Venue Name</label>
          <input
            id="venueName"
            name="venueName"
            type="text"
            value={formData.venueName}
            onChange={handleChange}
            required
          />
        </div>

        <div className="form-group">
          <label htmlFor="city">City</label>
          <input
            id="city"
            name="city"
            type="text"
            value={formData.city}
            onChange={handleChange}
            required
          />
        </div>

        <div className="form-group">
          <label htmlFor="dateTime">Date &amp; Time</label>
          <input
            id="dateTime"
            name="dateTime"
            type="datetime-local"
            value={formData.dateTime}
            onChange={handleChange}
            required
          />
        </div>

        <div className="form-group">
          <label htmlFor="skillLevel">Skill Level</label>
          <select
            id="skillLevel"
            name="skillLevel"
            value={formData.skillLevel}
            onChange={handleChange}
          >
            <option value="beginner">Beginner</option>
            <option value="intermediate">Intermediate</option>
            <option value="advanced">Advanced</option>
          </select>
        </div>

        <div className="form-group">
          <label htmlFor="minPoints">Minimum Points Required</label>
          <input
            id="minPoints"
            name="minPoints"
            type="number"
            min={0}
            value={formData.minPoints}
            onChange={handleChange}
          />
        </div>

        {formData.sport === 'chess' && (
          <div className="form-group">
            <label htmlFor="chessTimeControl">Chess Time Control (optional)</label>
            <input
              id="chessTimeControl"
              name="chessTimeControl"
              type="text"
              value={formData.chessTimeControl}
              onChange={handleChange}
            />
          </div>
        )}

        <div className="form-group">
          <label htmlFor="description">Description</label>
          <textarea
            id="description"
            name="description"
            rows={3}
            value={formData.description}
            onChange={handleChange}
          />
        </div>

        <div className="actions-row">
          <button type="submit" className="btn btn-primary" disabled={submitting}>
            {submitting ? 'Saving...' : 'Save Changes'}
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => navigate(`/games/${id}`)}
          >
            Cancel
          </button>
        </div>
      </form>
      </div>
    </div>
  );
}

export default EditGamePage;
