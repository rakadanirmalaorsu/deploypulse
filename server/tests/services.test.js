const request = require('supertest');
const db = require('./setup');
const Service = require('../src/models/Service');
const { app, loginAs } = require('./helpers');

beforeAll(async () => {
  await db.connect();
  await Service.init(); // make sure the unique index exists before the duplicate test
});
afterEach(db.clear);
afterAll(db.close);

describe('Services API', () => {
  it('requires authentication', async () => {
    expect((await request(app).get('/api/services')).status).toBe(401);
  });

  it('creates and lists services', async () => {
    const u = await loginAs();
    const res = await u.post('/api/services', { name: 'payments-api', team: 'Payments', repoUrl: 'https://github.com/acme/payments' });
    expect(res.status).toBe(201);

    const list = await u.get('/api/services');
    expect(list.body.data).toHaveLength(1);
    expect(list.body.data[0]).toMatchObject({ name: 'payments-api', health: 'healthy', openIncidents: 0 });
  });

  it('validates the service name and repo URL', async () => {
    const u = await loginAs();
    const res = await u.post('/api/services', { name: 'bad name!', repoUrl: 'nope' });
    expect(res.status).toBe(400);
    expect(res.body.errors.map((e) => e.field)).toEqual(expect.arrayContaining(['name', 'repoUrl']));
  });

  it('rejects a duplicate name for the same user, but allows it for another user', async () => {
    const a = await loginAs('a@example.com');
    await a.post('/api/services', { name: 'auth-api' });
    expect((await a.post('/api/services', { name: 'auth-api' })).status).toBe(409);

    const b = await loginAs('b@example.com');
    expect((await b.post('/api/services', { name: 'auth-api' })).status).toBe(201);
  });

  it('blocks deleting a service that has history unless force=true', async () => {
    const u = await loginAs();
    const svc = (await u.post('/api/services', { name: 'web' })).body.data;
    await u.post('/api/deployments', { service: svc._id, version: 'v1.0.0', environment: 'production' });

    expect((await u.del(`/api/services/${svc._id}`)).status).toBe(409);
    expect((await u.del(`/api/services/${svc._id}?force=true`)).status).toBe(200);
    expect((await u.get('/api/deployments')).body.data).toHaveLength(0);
  });

  it("cannot update another user's service", async () => {
    const a = await loginAs('a@example.com');
    const svc = (await a.post('/api/services', { name: 'web' })).body.data;
    const b = await loginAs('b@example.com');
    expect((await b.put(`/api/services/${svc._id}`, { team: 'hacked' })).status).toBe(404);
  });
});
