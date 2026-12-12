const request = require('supertest');
const app = require('../src/app');

// Registers a user and returns helpers that send authenticated requests as that user.
async function loginAs(email = 'dev@example.com') {
  const res = await request(app).post('/api/auth/register').send({ name: 'Dev', email, password: 'secret123' });
  const token = res.body.token;
  const withAuth = (req) => req.set('Authorization', `Bearer ${token}`);
  return {
    get: (url) => withAuth(request(app).get(url)),
    post: (url, body) => withAuth(request(app).post(url)).send(body),
    put: (url, body) => withAuth(request(app).put(url)).send(body),
    del: (url) => withAuth(request(app).delete(url)),
  };
}

module.exports = { app, loginAs };
