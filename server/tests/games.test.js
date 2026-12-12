const request = require('supertest');
const app = require('../app');
const JoinRequest = require('../models/JoinRequest');
const { setupTestDB, clearTestDB, teardownTestDB } = require('./setup');

let hostToken;
let otherToken;

function futureISO(hoursAhead = 24) {
  return new Date(Date.now() + hoursAhead * 60 * 60 * 1000).toISOString();
}

beforeAll(async () => {
  await setupTestDB();
});

beforeEach(async () => {
  await clearTestDB();

  const hostRes = await request(app).post('/api/auth/register').send({
    name: 'Host User',
    email: 'host@example.com',
    password: 'password123',
    city: 'Hyderabad',
  });
  hostToken = hostRes.body.token;

  const otherRes = await request(app).post('/api/auth/register').send({
    name: 'Other User',
    email: 'other@example.com',
    password: 'password123',
    city: 'Hyderabad',
  });
  otherToken = otherRes.body.token;
});

afterAll(async () => {
  await teardownTestDB();
});

describe('Games API & spotsTotal Calculation', () => {
  const combinations = [
    { sport: 'badminton', format: 'singles', hostPlaying: true, expectedSpotsTotal: 1 },
    { sport: 'badminton', format: 'singles', hostPlaying: false, expectedSpotsTotal: 2 },
    { sport: 'badminton', format: 'doubles', hostPlaying: true, expectedSpotsTotal: 3 },
    { sport: 'badminton', format: 'doubles', hostPlaying: false, expectedSpotsTotal: 4 },
    { sport: 'chess', format: '1v1', hostPlaying: true, expectedSpotsTotal: 1 },
    { sport: 'chess', format: '1v1', hostPlaying: false, expectedSpotsTotal: 2 },
  ];

  test.each(combinations)(
    'calculates spotsTotal=$expectedSpotsTotal for $sport $format (hostPlaying=$hostPlaying)',
    async ({ sport, format, hostPlaying, expectedSpotsTotal }) => {
      const res = await request(app)
        .post('/api/games')
        .set('Authorization', `Bearer ${hostToken}`)
        .send({
          sport,
          format,
          hostPlaying,
          title: `${sport} ${format} test`,
          venueName: 'Community Club',
          city: 'Hyderabad',
          dateTime: futureISO(24),
          skillLevel: 'intermediate',
        });

      expect(res.statusCode).toBe(201);
      expect(res.body.game.spotsTotal).toBe(expectedSpotsTotal);
      expect(res.body.game.spotsFilled).toBe(0);
      expect(res.body.game.status).toBe('open');
    }
  );

  test('rejects client-provided spotsTotal', async () => {
    const res = await request(app)
      .post('/api/games')
      .set('Authorization', `Bearer ${hostToken}`)
      .send({
        sport: 'badminton',
        format: 'singles',
        hostPlaying: true,
        spotsTotal: 99,
        title: 'Tampered Game',
        venueName: 'Club',
        city: 'Hyderabad',
        dateTime: futureISO(24),
        skillLevel: 'beginner',
      });

    expect(res.statusCode).toBe(400);
    expect(res.body.success).toBe(false);
  });

  test('returns 400 for invalid MongoDB ObjectId', async () => {
    const res = await request(app).get('/api/games/not-a-valid-object-id');
    expect(res.statusCode).toBe(400);
    expect(res.body.success).toBe(false);
  });

  test('enforces host permissions on edit and cancel', async () => {
    const createRes = await request(app)
      .post('/api/games')
      .set('Authorization', `Bearer ${hostToken}`)
      .send({
        sport: 'chess',
        format: '1v1',
        hostPlaying: true,
        title: 'Chess Meetup',
        venueName: 'Cafe',
        city: 'Hyderabad',
        dateTime: futureISO(24),
        skillLevel: 'beginner',
      });
    const gameId = createRes.body.game._id;

    const editByOther = await request(app)
      .put(`/api/games/${gameId}`)
      .set('Authorization', `Bearer ${otherToken}`)
      .send({ title: 'Hijacked' });
    expect(editByOther.statusCode).toBe(403);

    const cancelByOther = await request(app)
      .patch(`/api/games/${gameId}/cancel`)
      .set('Authorization', `Bearer ${otherToken}`);
    expect(cancelByOther.statusCode).toBe(403);
  });

  test('prevents changing sport, format, or hostPlaying after a player is accepted', async () => {
    const createRes = await request(app)
      .post('/api/games')
      .set('Authorization', `Bearer ${hostToken}`)
      .send({
        sport: 'badminton',
        format: 'doubles',
        hostPlaying: false,
        title: 'Doubles Match',
        venueName: 'Arena',
        city: 'Hyderabad',
        dateTime: futureISO(24),
        skillLevel: 'intermediate',
      });
    const gameId = createRes.body.game._id;

    const joinRes = await request(app)
      .post(`/api/games/${gameId}/join`)
      .set('Authorization', `Bearer ${otherToken}`);

    await request(app)
      .patch(`/api/requests/${joinRes.body.joinRequest._id}/respond`)
      .set('Authorization', `Bearer ${hostToken}`)
      .send({ action: 'accept' });

    const editRes = await request(app)
      .put(`/api/games/${gameId}`)
      .set('Authorization', `Bearer ${hostToken}`)
      .send({ format: 'singles' });

    expect(editRes.statusCode).toBe(400);
  });

  test('host cancellation closes pending requests without altering accepted records', async () => {
    const player2Res = await request(app).post('/api/auth/register').send({
      name: 'Player Two',
      email: 'player2@example.com',
      password: 'password123',
      city: 'Hyderabad',
    });

    const createRes = await request(app)
      .post('/api/games')
      .set('Authorization', `Bearer ${hostToken}`)
      .send({
        sport: 'badminton',
        format: 'doubles',
        hostPlaying: true,
        title: 'Cancelled Test',
        venueName: 'Arena',
        city: 'Hyderabad',
        dateTime: futureISO(24),
        skillLevel: 'beginner',
      });
    const gameId = createRes.body.game._id;

    const req1 = await request(app)
      .post(`/api/games/${gameId}/join`)
      .set('Authorization', `Bearer ${otherToken}`);
    await request(app)
      .patch(`/api/requests/${req1.body.joinRequest._id}/respond`)
      .set('Authorization', `Bearer ${hostToken}`)
      .send({ action: 'accept' });

    const req2 = await request(app)
      .post(`/api/games/${gameId}/join`)
      .set('Authorization', `Bearer ${player2Res.body.token}`);

    const cancelRes = await request(app)
      .patch(`/api/games/${gameId}/cancel`)
      .set('Authorization', `Bearer ${hostToken}`);
    expect(cancelRes.statusCode).toBe(200);
    expect(cancelRes.body.game.status).toBe('cancelled');

    const acceptedDoc = await JoinRequest.findById(req1.body.joinRequest._id);
    const pendingDoc = await JoinRequest.findById(req2.body.joinRequest._id);

    expect(acceptedDoc.status).toBe('accepted');
    expect(acceptedDoc.attendance).toBe('none');
    expect(pendingDoc.status).toBe('cancelled');
  });
});
