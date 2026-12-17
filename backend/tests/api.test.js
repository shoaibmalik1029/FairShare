jest.mock('pdfkit', () => jest.fn());
const request = require('supertest');
const app = require('../src/server');

describe('API Security & Health Endpoints', () => {
  test('GET /api/health returns 200 with uptimeSeconds and helmet headers', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.status).toBe('ok');
    expect(typeof res.body.data.uptimeSeconds).toBe('number');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
  });

  test('POST /api/auth/register with invalid email returns 400', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Test User', email: 'not-an-email', password: 'Password123' });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  test('GET /api/households without token returns 401', async () => {
    const res = await request(app).get('/api/households');
    expect(res.status).toBe(401);
  });

  test('GET /api/notifications without token returns 401', async () => {
    const res = await request(app).get('/api/notifications');
    expect(res.status).toBe(401);
  });
});
