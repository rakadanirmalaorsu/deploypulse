const db = require('./setup');
const { loginAs } = require('./helpers');

beforeAll(db.connect);
afterEach(db.clear);
afterAll(db.close);

describe('Deployments API', () => {
  let u;
  let svc;
  beforeEach(async () => {
    u = await loginAs();
    svc = (await u.post('/api/services', { name: 'payments-api' })).body.data;
  });

  it('creates a deployment as in_progress, then marks it successful with finishedAt', async () => {
    const created = await u.post('/api/deployments', { service: svc._id, version: 'v1.2.0', environment: 'production', commitSha: 'a1b2c3d' });
    expect(created.status).toBe(201);
    expect(created.body.data.status).toBe('in_progress');
    expect(created.body.data.finishedAt).toBeUndefined();
    expect(created.body.data.service.name).toBe('payments-api');

    const done = await u.put(`/api/deployments/${created.body.data._id}`, { status: 'success' });
    expect(done.status).toBe(200);
    expect(done.body.data.finishedAt).toBeDefined();
    expect(done.body.data.durationMinutes).not.toBeNull();
  });

  it('validates environment, status, commit SHA and dates', async () => {
    const res = await u.post('/api/deployments', {
      service: svc._id,
      version: '',
      environment: 'prod',
      status: 'done',
      commitSha: 'xyz',
      startedAt: '2026-12-10T10:00:00Z',
      finishedAt: '2026-12-10T09:00:00Z',
    });
    expect(res.status).toBe(400);
    expect(res.body.errors.map((e) => e.field)).toEqual(
      expect.arrayContaining(['version', 'environment', 'status', 'commitSha', 'finishedAt'])
    );
  });

  it("cannot deploy to another user's service", async () => {
    const other = await loginAs('other@example.com');
    const res = await other.post('/api/deployments', { service: svc._id, version: 'v1', environment: 'staging' });
    expect(res.status).toBe(404);
  });

  it('filters by environment and status, and paginates', async () => {
    await u.post('/api/deployments', { service: svc._id, version: 'v1', environment: 'staging', status: 'success' });
    await u.post('/api/deployments', { service: svc._id, version: 'v2', environment: 'production', status: 'failed' });
    await u.post('/api/deployments', { service: svc._id, version: 'v3', environment: 'production', status: 'success' });

    expect((await u.get('/api/deployments?environment=production')).body.data).toHaveLength(2);
    const failed = await u.get('/api/deployments?status=failed');
    expect(failed.body.data.map((d) => d.version)).toEqual(['v2']);

    const page2 = await u.get('/api/deployments?limit=2&page=2');
    expect(page2.body.data).toHaveLength(1);
    expect(page2.body.pagination).toMatchObject({ total: 3, pages: 2 });

    expect((await u.get('/api/deployments?environment=prod')).status).toBe(400);
  });

  it('deletes a deployment', async () => {
    const d = (await u.post('/api/deployments', { service: svc._id, version: 'v1', environment: 'staging' })).body.data;
    expect((await u.del(`/api/deployments/${d._id}`)).status).toBe(200);
    expect((await u.del(`/api/deployments/${d._id}`)).status).toBe(404);
  });
});
