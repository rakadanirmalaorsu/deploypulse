const db = require('./setup');
const { loginAs } = require('./helpers');

beforeAll(db.connect);
afterEach(db.clear);
afterAll(db.close);

describe('Incidents API and metrics', () => {
  let u;
  let svc;
  beforeEach(async () => {
    u = await loginAs();
    svc = (await u.post('/api/services', { name: 'checkout' })).body.data;
  });

  it('opens an incident linked to a deployment and marks the service degraded', async () => {
    const dep = (await u.post('/api/deployments', { service: svc._id, version: 'v2.0.0', environment: 'production', status: 'success' })).body.data;
    const res = await u.post('/api/incidents', { service: svc._id, deployment: dep._id, title: 'Checkout 500 errors', severity: 'SEV1' });
    expect(res.status).toBe(201);
    expect(res.body.data.status).toBe('open');
    expect(res.body.data.updates).toHaveLength(1);

    const services = await u.get('/api/services');
    expect(services.body.data[0]).toMatchObject({ health: 'degraded', openIncidents: 1 });
  });

  it('rejects a linked deployment from a different service', async () => {
    const other = (await u.post('/api/services', { name: 'search' })).body.data;
    const dep = (await u.post('/api/deployments', { service: other._id, version: 'v1', environment: 'production' })).body.data;
    const res = await u.post('/api/incidents', { service: svc._id, deployment: dep._id, title: 'x', severity: 'SEV3' });
    expect(res.status).toBe(400);
  });

  it('validates severity and title', async () => {
    const res = await u.post('/api/incidents', { service: svc._id, severity: 'P1' });
    expect(res.status).toBe(400);
    expect(res.body.errors.map((e) => e.field)).toEqual(expect.arrayContaining(['title', 'severity']));
  });

  it('records timeline updates and sets resolvedAt on resolve', async () => {
    const inc = (await u.post('/api/incidents', { service: svc._id, title: 'Slow responses', severity: 'SEV2' })).body.data;

    const note = await u.post(`/api/incidents/${inc._id}/updates`, { message: 'Rolled back to v1.9.3', status: 'monitoring' });
    expect(note.status).toBe(201);
    expect(note.body.data.status).toBe('monitoring');

    const resolved = await u.put(`/api/incidents/${inc._id}`, { status: 'resolved' });
    expect(resolved.body.data.resolvedAt).toBeDefined();
    expect(resolved.body.data.minutesToResolve).not.toBeNull();
    // opened + manual note + automatic status-change entry
    expect(resolved.body.data.updates).toHaveLength(3);

    const reopened = await u.put(`/api/incidents/${inc._id}`, { status: 'investigating' });
    expect(reopened.body.data.resolvedAt).toBeUndefined();

    expect((await u.post(`/api/incidents/${inc._id}/updates`, { message: '' })).status).toBe(400);
  });

  it('filters active incidents', async () => {
    const a = (await u.post('/api/incidents', { service: svc._id, title: 'A', severity: 'SEV3' })).body.data;
    await u.post('/api/incidents', { service: svc._id, title: 'B', severity: 'SEV4' });
    await u.put(`/api/incidents/${a._id}`, { status: 'resolved' });

    const active = await u.get('/api/incidents?active=true');
    expect(active.body.data.map((i) => i.title)).toEqual(['B']);
  });

  it('calculates success rate, change failure rate, MTTR and open incidents', async () => {
    const mk = (body) => u.post('/api/deployments', { service: svc._id, environment: 'production', ...body });
    await mk({ version: 'v1', status: 'success' });
    await mk({ version: 'v2', status: 'failed' });
    const v3 = (await mk({ version: 'v3', status: 'success' })).body.data;
    await mk({ version: 'v4', status: 'success' });

    // v3 "succeeded" but caused an incident -> counts towards change failure rate
    const inc = (await u.post('/api/incidents', { service: svc._id, deployment: v3._id, title: 'Bug', severity: 'SEV2' })).body.data;
    await u.put(`/api/incidents/${inc._id}`, { status: 'resolved' });
    await u.post('/api/incidents', { service: svc._id, title: 'Still open', severity: 'SEV1' });

    const m = (await u.get('/api/metrics')).body.data;
    expect(m.totalDeploys).toBe(4);
    expect(m.deploySuccessRate).toBe(75); // 3 of 4
    expect(m.changeFailureRate).toBe(50); // v2 failed + v3 caused incident
    expect(m.resolvedIncidents).toBe(1);
    expect(m.mttrMinutes).toBeGreaterThanOrEqual(0);
    expect(m.openIncidents).toMatchObject({ SEV1: 1, SEV2: 0 });
    expect(m.deploysPerDay).toHaveLength(14);
    expect(m.deploysPerDay.at(-1).total).toBe(4);
  });

  it("keeps each user's incidents private", async () => {
    const inc = (await u.post('/api/incidents', { service: svc._id, title: 'A', severity: 'SEV3' })).body.data;
    const other = await loginAs('other@example.com');
    expect((await other.get(`/api/incidents/${inc._id}`)).status).toBe(404);
    expect((await other.get('/api/incidents')).body.data).toHaveLength(0);
    expect((await other.get('/api/metrics')).body.data.openIncidents.SEV3).toBe(0);
  });
});
