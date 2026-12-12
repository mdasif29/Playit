const {
  calculateSpotsTotal,
  isValidSportFormat,
  isValidSportMode,
  getAllowedSports,
} = require('../config/sports');

describe('Sports Configuration & spotsTotal Calculation', () => {
  test('supports badminton and chess', () => {
    expect(getAllowedSports()).toEqual(['badminton', 'chess']);
  });

  test('badminton singles + hostPlaying true => 1 spot for others', () => {
    expect(calculateSpotsTotal('badminton', 'singles', true)).toBe(1);
  });

  test('badminton singles + hostPlaying false => 2 spots for others', () => {
    expect(calculateSpotsTotal('badminton', 'singles', false)).toBe(2);
  });

  test('badminton doubles + hostPlaying true => 3 spots for others', () => {
    expect(calculateSpotsTotal('badminton', 'doubles', true)).toBe(3);
  });

  test('badminton doubles + hostPlaying false => 4 spots for others', () => {
    expect(calculateSpotsTotal('badminton', 'doubles', false)).toBe(4);
  });

  test('chess 1v1 + hostPlaying true => 1 spot for others', () => {
    expect(calculateSpotsTotal('chess', '1v1', true)).toBe(1);
  });

  test('chess 1v1 + hostPlaying false => 2 spots for others', () => {
    expect(calculateSpotsTotal('chess', '1v1', false)).toBe(2);
  });

  test('throws 400 AppError for unsupported sport or format', () => {
    expect(() => calculateSpotsTotal('cricket', 't20', true)).toThrow('Unsupported sport');
    expect(() => calculateSpotsTotal('badminton', 'triples', true)).toThrow('Unsupported format');
  });

  test('validates sport formats and offline-only mode', () => {
    expect(isValidSportFormat('badminton', 'singles')).toBe(true);
    expect(isValidSportFormat('badminton', 'doubles')).toBe(true);
    expect(isValidSportFormat('chess', '1v1')).toBe(true);
    expect(isValidSportFormat('chess', 'doubles')).toBe(false);

    expect(isValidSportMode('badminton', 'in-person')).toBe(true);
    expect(isValidSportMode('chess', 'in-person')).toBe(true);
    expect(isValidSportMode('chess', 'online')).toBe(false);
  });
});
