const request = require('supertest');
const app = require('../app');
const { setupTestDB, clearTestDB, teardownTestDB } = require('./setup');

beforeAll(async () => {
  await setupTestDB();
});

beforeEach(async () => {
  await clearTestDB();
});

afterAll(async () => {
  await teardownTestDB();
});

describe('Authentication API', () => {
  const sampleUser = {
    name: 'Aarav',
    email: 'aarav@example.com',
    password: 'password123',
    city: 'Hyderabad',
    chessUsername: 'aarav_chess',
  };

  test('registers a new user with 10 default points and never returns password hash', async () => {
    const res = await request(app).post('/api/auth/register').send(sampleUser);

    expect(res.statusCode).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.token).toBeDefined();
    expect(res.body.user.email).toBe('aarav@example.com');
    expect(res.body.user.points).toBe(10);
    expect(res.body.user.password).toBeUndefined();
  });

  test('rejects duplicate email registration with 409', async () => {
    await request(app).post('/api/auth/register').send(sampleUser);
    const res = await request(app).post('/api/auth/register').send(sampleUser);

    expect(res.statusCode).toBe(409);
    expect(res.body.success).toBe(false);
  });

  test('logs in with valid credentials and rejects invalid password', async () => {
    await request(app).post('/api/auth/register').send(sampleUser);

    const okRes = await request(app).post('/api/auth/login').send({
      email: sampleUser.email,
      password: sampleUser.password,
    });
    expect(okRes.statusCode).toBe(200);
    expect(okRes.body.token).toBeDefined();
    expect(okRes.body.user.password).toBeUndefined();

    const badRes = await request(app).post('/api/auth/login').send({
      email: sampleUser.email,
      password: 'wrongpassword',
    });
    expect(badRes.statusCode).toBe(401);
    expect(badRes.body.success).toBe(false);
  });

  test('protects /api/auth/me without token and returns user with valid token', async () => {
    const noTokenRes = await request(app).get('/api/auth/me');
    expect(noTokenRes.statusCode).toBe(401);

    const regRes = await request(app).post('/api/auth/register').send(sampleUser);
    const meRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${regRes.body.token}`);

    expect(meRes.statusCode).toBe(200);
    expect(meRes.body.user.email).toBe(sampleUser.email);
    expect(meRes.body.user.password).toBeUndefined();
  });
});
