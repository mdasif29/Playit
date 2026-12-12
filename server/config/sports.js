const AppError = require('../utils/AppError');

// Single source of truth for supported sports, formats, modes, and player counts.
// Adding a new sport only requires adding an entry here.
const SPORTS_CONFIG = {
  badminton: {
    label: 'Badminton',
    allowedModes: ['in-person'],
    defaultMode: 'in-person',
    formats: {
      singles: { label: 'Singles', playersRequired: 2 },
      doubles: { label: 'Doubles', playersRequired: 4 },
    },
  },
  chess: {
    label: 'Chess',
    allowedModes: ['in-person'],
    defaultMode: 'in-person',
    defaultFormat: '1v1',
    formats: {
      '1v1': { label: '1 vs 1', playersRequired: 2 },
    },
  },
};

function getAllowedSports() {
  return Object.keys(SPORTS_CONFIG);
}

function getSportConfig(sport) {
  if (!sport || typeof sport !== 'string') return null;
  return SPORTS_CONFIG[sport.toLowerCase().trim()] || null;
}

function getAllowedFormats(sport) {
  const config = getSportConfig(sport);
  return config ? Object.keys(config.formats) : [];
}

function getAllowedModes(sport) {
  const config = getSportConfig(sport);
  return config ? config.allowedModes : [];
}

function isValidSportFormat(sport, format) {
  const config = getSportConfig(sport);
  if (!config || !format || typeof format !== 'string') return false;
  return Boolean(config.formats[format.toLowerCase().trim()]);
}

function isValidSportMode(sport, mode) {
  const config = getSportConfig(sport);
  if (!config || !mode || typeof mode !== 'string') return false;
  return config.allowedModes.includes(mode.toLowerCase().trim());
}

/**
 * Calculates how many spots are open for OTHER players.
 * If the host is also playing, the host already takes 1 required place.
 */
function calculateSpotsTotal(sport, format, hostPlaying) {
  const config = getSportConfig(sport);
  if (!config) {
    throw new AppError(`Unsupported sport: ${sport}`, 400);
  }

  const normalizedFormat = typeof format === 'string' ? format.toLowerCase().trim() : '';
  const formatConfig = config.formats[normalizedFormat];
  if (!formatConfig) {
    throw new AppError(`Unsupported format "${format}" for sport "${sport}"`, 400);
  }

  const playersRequired = formatConfig.playersRequired;
  return hostPlaying ? playersRequired - 1 : playersRequired;
}

module.exports = {
  SPORTS_CONFIG,
  getAllowedSports,
  getSportConfig,
  getAllowedFormats,
  getAllowedModes,
  isValidSportFormat,
  isValidSportMode,
  calculateSpotsTotal,
};
