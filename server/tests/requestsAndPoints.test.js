const request = require('supertest');
const app = require('../app');
const Game = require('../models/Game');
const User = require('../models/User');
const { setupTestDB, clearTestDB, teardownTestDB } = require('./setup');

function futureISO(hoursAhead = 24) {
  return new Date(Date.now() + hoursAhead * 60 * 60 * 1000).toISOString();
}

async function registerUser(name, email, points = 10) {
  const res = await request(app).post('/api/auth/register').send({
    name,
    email,
    password: 'password123',
    city: 'Hyderabad',
  });
  if (points !== 10) {
    await User.findByIdAndUpdate(res.body.user._id, { points });
  }
  return { token: res.body.token, user: res.body.user };
}

beforeAll(async () => {
  await setupTestDB();
});

beforeEach(async () => {
  await clearTestDB();
});

afterAll(async () => {
  await teardownTestDB();
});

describe('Join Requests, Concurrency, and Attendance Points', () => {
  test('host cannot join own game and duplicate join is rejected', async () => {
    const host = await registerUser('Host', 'host@example.com');
    const player = await registerUser('Player', 'player@example.com');

    const gameRes = await request(app)
      .post('/api/games')
      .set('Authorization', `Bearer ${host.token}`)
      .send({
        sport: 'badminton',
        format: 'singles',
        hostPlaying: true,
        title: 'Singles Game',
        venueName: 'Court 1',
        city: 'Hyderabad',
        dateTime: futureISO(24),
        skillLevel: 'beginner',
      });
    const gameId = gameRes.body.game._id;

    const hostJoin = await request(app)
      .post(`/api/games/${gameId}/join`)
      .set('Authorization', `Bearer ${host.token}`);
    expect(hostJoin.statusCode).toBe(400);

    const firstJoin = await request(app)
      .post(`/api/games/${gameId}/join`)
      .set('Authorization', `Bearer ${player.token}`);
    expect(firstJoin.statusCode).toBe(201);

    const dupJoin = await request(app)
      .post(`/api/games/${gameId}/join`)
      .set('Authorization', `Bearer ${player.token}`);
    expect(dupJoin.statusCode).toBe(409);
  });

  test('enforces minPoints to join', async () => {
    const host = await registerUser('Host', 'host@example.com');
    const lowPlayer = await registerUser('Low', 'low@example.com', 5);

    const gameRes = await request(app)
      .post('/api/games')
      .set('Authorization', `Bearer ${host.token}`)
      .send({
        sport: 'chess',
        format: '1v1',
        hostPlaying: true,
        title: 'High Trust Chess',
        venueName: 'Club',
        city: 'Hyderabad',
        dateTime: futureISO(24),
        skillLevel: 'intermediate',
        minPoints: 12,
      });

    const joinRes = await request(app)
      .post(`/api/games/${gameRes.body.game._id}/join`)
      .set('Authorization', `Bearer ${lowPlayer.token}`);
    expect(joinRes.statusCode).toBe(403);
  });

  test('accepting fills spots, removing/leaving decrements spotsFilled and reopens full game', async () => {
    const host = await registerUser('Host', 'host@example.com');
    const p1 = await registerUser('P1', 'p1@example.com');
    const p2 = await registerUser('P2', 'p2@example.com');

    const gameRes = await request(app)
      .post('/api/games')
      .set('Authorization', `Bearer ${host.token}`)
      .send({
        sport: 'badminton',
        format: 'singles',
        hostPlaying: true,
        title: '1v1 Singles',
        venueName: 'Court A',
        city: 'Hyderabad',
        dateTime: futureISO(24),
        skillLevel: 'beginner',
      });
    const gameId = gameRes.body.game._id;

    const j1 = await request(app)
      .post(`/api/games/${gameId}/join`)
      .set('Authorization', `Bearer ${p1.token}`);
    const j2 = await request(app)
      .post(`/api/games/${gameId}/join`)
      .set('Authorization', `Bearer ${p2.token}`);

    // Accept p1 -> game becomes full (1/1)
    const acceptRes = await request(app)
      .patch(`/api/requests/${j1.body.joinRequest._id}/respond`)
      .set('Authorization', `Bearer ${host.token}`)
      .send({ action: 'accept' });
    expect(acceptRes.statusCode).toBe(200);
    expect(acceptRes.body.game.spotsFilled).toBe(1);
    expect(acceptRes.body.game.status).toBe('full');

    // New player cannot join a full game
    const p3 = await registerUser('P3', 'p3@example.com');
    const fullJoin = await request(app)
      .post(`/api/games/${gameId}/join`)
      .set('Authorization', `Bearer ${p3.token}`);
    expect(fullJoin.statusCode).toBe(400);

    // Player leaves -> spotsFilled drops to 0 and status returns to open
    const leaveRes = await request(app)
      .patch(`/api/requests/${j1.body.joinRequest._id}/cancel`)
      .set('Authorization', `Bearer ${p1.token}`);
    expect(leaveRes.statusCode).toBe(200);
    expect(leaveRes.body.game.spotsFilled).toBe(0);
    expect(leaveRes.body.game.status).toBe('open');

    // Player who cancelled is allowed to request again
    const rejoinRes = await request(app)
      .post(`/api/games/${gameId}/join`)
      .set('Authorization', `Bearer ${p1.token}`);
    expect(rejoinRes.statusCode).toBe(201);

    // Accept p2, then host removes p2 -> spotsFilled returns to 0 and status to open
    await request(app)
      .patch(`/api/requests/${j2.body.joinRequest._id}/respond`)
      .set('Authorization', `Bearer ${host.token}`)
      .send({ action: 'accept' });

    const removeRes = await request(app)
      .patch(`/api/requests/${j2.body.joinRequest._id}/remove`)
      .set('Authorization', `Bearer ${host.token}`);
    expect(removeRes.statusCode).toBe(200);
    expect(removeRes.body.game.spotsFilled).toBe(0);
    expect(removeRes.body.game.status).toBe('open');
  });

  test('two simultaneous accept requests cannot overfill a game with 1 spot left', async () => {
    const host = await registerUser('Host', 'host@example.com');
    const p1 = await registerUser('P1', 'p1@example.com');
    const p2 = await registerUser('P2', 'p2@example.com');

    const gameRes = await request(app)
      .post('/api/games')
      .set('Authorization', `Bearer ${host.token}`)
      .send({
        sport: 'chess',
        format: '1v1',
        hostPlaying: true,
        title: 'Concurrency Chess',
        venueName: 'Table 1',
        city: 'Hyderabad',
        dateTime: futureISO(24),
        skillLevel: 'intermediate',
      });
    const gameId = gameRes.body.game._id;

    const j1 = await request(app)
      .post(`/api/games/${gameId}/join`)
      .set('Authorization', `Bearer ${p1.token}`);
    const j2 = await request(app)
      .post(`/api/games/${gameId}/join`)
      .set('Authorization', `Bearer ${p2.token}`);

    const [r1, r2] = await Promise.all([
      request(app)
        .patch(`/api/requests/${j1.body.joinRequest._id}/respond`)
        .set('Authorization', `Bearer ${host.token}`)
        .send({ action: 'accept' }),
      request(app)
        .patch(`/api/requests/${j2.body.joinRequest._id}/respond`)
        .set('Authorization', `Bearer ${host.token}`)
        .send({ action: 'accept' }),
    ]);

    const statuses = [r1.statusCode, r2.statusCode].sort();
    expect(statuses).toEqual([200, 409]);

    const updatedGame = await Game.findById(gameId);
    expect(updatedGame.spotsFilled).toBe(1);
    expect(updatedGame.status).toBe('full');
  });

  test('attendance rules: only after game time, once per player, +2 attended, -3 no-show, host excluded', async () => {
    const host = await registerUser('Host', 'host@example.com');
    const p1 = await registerUser('P1', 'p1@example.com');
    const p2 = await registerUser('P2', 'p2@example.com');

    const gameRes = await request(app)
      .post('/api/games')
      .set('Authorization', `Bearer ${host.token}`)
      .send({
        sport: 'badminton',
        format: 'doubles',
        hostPlaying: true,
        title: 'Attendance Match',
        venueName: 'Arena',
        city: 'Hyderabad',
        dateTime: futureISO(24),
        skillLevel: 'beginner',
      });
    const gameId = gameRes.body.game._id;

    const j1 = await request(app)
      .post(`/api/games/${gameId}/join`)
      .set('Authorization', `Bearer ${p1.token}`);
    const j2 = await request(app)
      .post(`/api/games/${gameId}/join`)
      .set('Authorization', `Bearer ${p2.token}`);

    await request(app)
      .patch(`/api/requests/${j1.body.joinRequest._id}/respond`)
      .set('Authorization', `Bearer ${host.token}`)
      .send({ action: 'accept' });
    await request(app)
      .patch(`/api/requests/${j2.body.joinRequest._id}/respond`)
      .set('Authorization', `Bearer ${host.token}`)
      .send({ action: 'accept' });

    // Cannot mark attendance before game time
    const earlyRes = await request(app)
      .patch(`/api/requests/${j1.body.joinRequest._id}/attendance`)
      .set('Authorization', `Bearer ${host.token}`)
      .send({ attendance: 'attended' });
    expect(earlyRes.statusCode).toBe(400);

    // Move game dateTime into the past to simulate game completion
    await Game.findByIdAndUpdate(gameId, {
      dateTime: new Date(Date.now() - 2 * 60 * 60 * 1000),
    });

    // Mark p1 attended (+2 => 12) and verify duplicate/concurrent marking is blocked
    const [att1, att1Dup] = await Promise.all([
      request(app)
        .patch(`/api/requests/${j1.body.joinRequest._id}/attendance`)
        .set('Authorization', `Bearer ${host.token}`)
        .send({ attendance: 'attended' }),
      request(app)
        .patch(`/api/requests/${j1.body.joinRequest._id}/attendance`)
        .set('Authorization', `Bearer ${host.token}`)
        .send({ attendance: 'attended' }),
    ]);

    expect([att1.statusCode, att1Dup.statusCode].sort()).toEqual([200, 409]);

    const p1Doc = await User.findById(p1.user._id);
    expect(p1Doc.points).toBe(12);

    // Mark p2 no-show (-3 => 7)
    const noShowRes = await request(app)
      .patch(`/api/requests/${j2.body.joinRequest._id}/attendance`)
      .set('Authorization', `Bearer ${host.token}`)
      .send({ attendance: 'no-show' });
    expect(noShowRes.statusCode).toBe(200);

    const p2Doc = await User.findById(p2.user._id);
    expect(p2Doc.points).toBe(7);

    // Host points stay unchanged at 10
    const hostDoc = await User.findById(host.user._id);
    expect(hostDoc.points).toBe(10);
  });
});
