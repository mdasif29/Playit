import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api, { getErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';

function CreateGamePage() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    sport: 'badminton',
    format: 'singles',
    mode: 'in-person',
    title: '',
    hostPlaying: true,
    venueName: '',
    city: user?.city || '',
    dateTime: '',
    skillLevel: 'beginner',
    minPoints: 0,
    chessTimeControl: '',
    description: '',
  });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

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
      // Never calculate or send spotsTotal from the frontend; server computes it
      const payload = {
        sport: formData.sport,
        format: formData.format,
        mode: formData.mode,
        title: formData.title,
        hostPlaying: formData.hostPlaying,
        venueName: formData.venueName,
        city: formData.city,
        dateTime: new Date(formData.dateTime).toISOString(),
        skillLevel: formData.skillLevel,
        minPoints: Number(formData.minPoints) || 0,
        chessTimeControl: formData.sport === 'chess' ? formData.chessTimeControl : '',
        description: formData.description,
      };

      const res = await api.post('/games', payload);
      navigate(`/games/${res.data.game._id}`);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to create game'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="form-card form-card-shell">
      <div className="form-card-banner banner-purple">
        <h2>Create Offline Game</h2>
        <span className="badge badge-host">IN-PERSON</span>
      </div>
      <div className="form-card-body">
        <p className="muted">
          All games are in-person meetups. Available player spots are calculated on the server.
        </p>
        {error && <div className="error-box">{error}</div>}

        <form onSubmit={handleSubmit}>
        <div className="form-group">
          <label htmlFor="sport">Sport</label>
          <select id="sport" name="sport" value={formData.sport} onChange={handleSportChange}>
            <option value="badminton">Badminton</option>
            <option value="chess">Chess</option>
          </select>
        </div>

        <div className="form-group">
          <label htmlFor="format">Format</label>
          <select id="format" name="format" value={formData.format} onChange={handleChange}>
            {formData.sport === 'badminton' ? (
              <>
                <option value="singles">Singles (2 players total)</option>
                <option value="doubles">Doubles (4 players total)</option>
              </>
            ) : (
              <option value="1v1">1 vs 1 (2 players total)</option>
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
            placeholder="e.g. Evening Badminton Doubles"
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
            placeholder="e.g. City Sports Arena / Cafe Chess Corner"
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
              placeholder="e.g. Rapid 10+0 or Blitz 5+3"
            />
          </div>
        )}

        <div className="form-group">
          <label htmlFor="description">Description (optional)</label>
          <textarea
            id="description"
            name="description"
            rows={3}
            value={formData.description}
            onChange={handleChange}
            placeholder="Court details, equipment notes, etc."
          />
        </div>

        <button type="submit" className="btn btn-primary" disabled={submitting}>
          {submitting ? 'Creating...' : 'Create Game'}
        </button>
      </form>
      </div>
    </div>
  );
}

export default CreateGamePage;
