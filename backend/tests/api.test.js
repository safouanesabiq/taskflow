const fs = require('fs');
const path = require('path');
const request = require('supertest');
const { newDb } = require('pg-mem');
const { createApp } = require('../src/app');

let app;

beforeAll(async () => {
  const db = newDb();
  const { Pool } = db.adapters.createPg();
  const pool = new Pool();
  await pool.query(fs.readFileSync(path.join(__dirname, '../src/db/schema.sql'), 'utf8'));
  app = createApp({ pool, jwtSecret: 'test-secret-test-secret', authRateLimit: 1000 });
});

async function signup(email, name = 'Test User') {
  const res = await request(app)
    .post('/api/auth/register')
    .send({ name, email, password: 'password123' });
  return res;
}
const bearer = (token) => ({ Authorization: `Bearer ${token}` });

describe('Santé et métriques', () => {
  test('GET /health', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
  });
  test('GET /ready vérifie la base', async () => {
    const res = await request(app).get('/ready');
    expect(res.status).toBe(200);
  });
  test('GET /metrics expose le format Prometheus', async () => {
    const res = await request(app).get('/metrics');
    expect(res.status).toBe(200);
    expect(res.text).toContain('http_request_duration_seconds');
  });
});

describe('Authentification', () => {
  test('inscription réussie puis email dupliqué refusé', async () => {
    const ok = await signup('alice@example.com', 'Alice');
    expect(ok.status).toBe(201);
    expect(ok.body.token).toBeDefined();
    expect(ok.body.user).toEqual({ id: expect.any(Number), name: 'Alice', email: 'alice@example.com' });
    const dup = await signup('ALICE@example.com');
    expect(dup.status).toBe(409);
  });

  test('mot de passe trop court refusé', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Bob', email: 'bob@example.com', password: 'short' });
    expect(res.status).toBe(400);
    expect(res.body.details.password).toBeDefined();
  });

  test('connexion correcte et incorrecte', async () => {
    await signup('carol@example.com', 'Carol');
    const good = await request(app)
      .post('/api/auth/login')
      .send({ email: 'carol@example.com', password: 'password123' });
    expect(good.status).toBe(200);
    expect(good.body.token).toBeDefined();
    const bad = await request(app)
      .post('/api/auth/login')
      .send({ email: 'carol@example.com', password: 'wrong-password' });
    expect(bad.status).toBe(401);
    const unknown = await request(app)
      .post('/api/auth/login')
      .send({ email: 'nobody@example.com', password: 'password123' });
    expect(unknown.status).toBe(401);
  });
});

describe('Tâches', () => {
  let token;
  beforeAll(async () => {
    token = (await signup('dave@example.com', 'Dave')).body.token;
  });

  test('accès refusé sans token ou avec un faux token', async () => {
    expect((await request(app).get('/api/tasks')).status).toBe(401);
    expect((await request(app).get('/api/tasks').set(bearer('faux'))).status).toBe(401);
  });

  test('cycle complet : créer, lire, modifier, supprimer', async () => {
    const created = await request(app)
      .post('/api/tasks')
      .set(bearer(token))
      .send({ title: 'Écrire le rapport', priority: 'high', dueDate: '2030-01-15' });
    expect(created.status).toBe(201);
    expect(created.body).toMatchObject({
      title: 'Écrire le rapport',
      status: 'todo',
      priority: 'high',
      dueDate: '2030-01-15',
    });
    const id = created.body.id;

    const list = await request(app).get('/api/tasks').set(bearer(token));
    expect(list.body.map((t) => t.id)).toContain(id);

    const updated = await request(app)
      .put(`/api/tasks/${id}`)
      .set(bearer(token))
      .send({ status: 'in_progress' });
    expect(updated.status).toBe(200);
    expect(updated.body.status).toBe('in_progress');
    expect(updated.body.title).toBe('Écrire le rapport');

    const del = await request(app).delete(`/api/tasks/${id}`).set(bearer(token));
    expect(del.status).toBe(204);
    const gone = await request(app).get(`/api/tasks/${id}`).set(bearer(token));
    expect(gone.status).toBe(404);
  });

  test('validation : titre vide, statut inconnu, corps vide', async () => {
    const r1 = await request(app).post('/api/tasks').set(bearer(token)).send({ title: '  ' });
    expect(r1.status).toBe(400);
    const r2 = await request(app)
      .post('/api/tasks')
      .set(bearer(token))
      .send({ title: 'x', status: 'archived' });
    expect(r2.status).toBe(400);
    const t = await request(app).post('/api/tasks').set(bearer(token)).send({ title: 'ok' });
    const r3 = await request(app).put(`/api/tasks/${t.body.id}`).set(bearer(token)).send({});
    expect(r3.status).toBe(400);
  });

  test('isolation : un utilisateur ne voit pas les tâches d\'un autre', async () => {
    const other = (await signup('erin@example.com', 'Erin')).body.token;
    const t = await request(app).post('/api/tasks').set(bearer(token)).send({ title: 'Privée' });
    const read = await request(app).get(`/api/tasks/${t.body.id}`).set(bearer(other));
    expect(read.status).toBe(404);
    const upd = await request(app).put(`/api/tasks/${t.body.id}`).set(bearer(other)).send({ title: 'Piratée' });
    expect(upd.status).toBe(404);
    const del = await request(app).delete(`/api/tasks/${t.body.id}`).set(bearer(other));
    expect(del.status).toBe(404);
    const list = await request(app).get('/api/tasks').set(bearer(other));
    expect(list.body).toHaveLength(0);
  });

  test('filtres par statut et recherche', async () => {
    const tok = (await signup('frank@example.com', 'Frank')).body.token;
    await request(app).post('/api/tasks').set(bearer(tok)).send({ title: 'Déployer Kubernetes', status: 'done' });
    await request(app).post('/api/tasks').set(bearer(tok)).send({ title: 'Configurer Grafana' });
    const done = await request(app).get('/api/tasks?status=done').set(bearer(tok));
    expect(done.body).toHaveLength(1);
    const search = await request(app).get('/api/tasks?q=grafana').set(bearer(tok));
    expect(search.body).toHaveLength(1);
    expect(search.body[0].title).toBe('Configurer Grafana');
  });
});

describe('Statistiques', () => {
  test('compteurs, retard et taux de complétion', async () => {
    const tok = (await signup('gina@example.com', 'Gina')).body.token;
    const post = (body) => request(app).post('/api/tasks').set(bearer(tok)).send(body);
    await post({ title: 'a', status: 'done', priority: 'high' });
    await post({ title: 'b', status: 'in_progress' });
    await post({ title: 'c', status: 'todo', dueDate: '2000-01-01' }); // en retard
    await post({ title: 'd', status: 'done', dueDate: '2000-01-01' }); // fait → pas en retard

    const res = await request(app).get('/api/stats').set(bearer(tok));
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      total: 4,
      byStatus: { todo: 1, in_progress: 1, done: 2 },
      byPriority: { low: 0, medium: 3, high: 1 },
      overdue: 1,
      completionRate: 50,
    });
  });

  test('statistiques vides pour un nouvel utilisateur', async () => {
    const tok = (await signup('hugo@example.com', 'Hugo')).body.token;
    const res = await request(app).get('/api/stats').set(bearer(tok));
    expect(res.body.total).toBe(0);
    expect(res.body.completionRate).toBe(0);
  });
});
