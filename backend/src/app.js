const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
const { createObservability } = require('./middleware/observability');
const { requireAuth } = require('./middleware/auth');
const { authRouter } = require('./routes/auth');
const { tasksRouter } = require('./routes/tasks');
const { statsRouter } = require('./routes/stats');

// Fabrique de l'application : le pool PostgreSQL est injecté (utile pour les tests).
function createApp({ pool, jwtSecret, corsOrigin, authRateLimit = 30 }) {
  if (!jwtSecret) throw new Error('jwtSecret requis');
  const app = express();
  const obs = createObservability();

  app.set('trust proxy', 1); // derrière Ingress / Nginx
  app.disable('x-powered-by');
  app.use(helmet());
  app.use(cors({ origin: corsOrigin || false }));
  app.use(express.json({ limit: '100kb' }));
  app.use(obs.middleware);

  // Sondes Kubernetes + métriques Prometheus
  app.get('/health', (_req, res) => res.json({ status: 'ok' }));
  app.get('/ready', async (_req, res) => {
    try {
      await pool.query('SELECT 1');
      res.json({ status: 'ready' });
    } catch {
      res.status(503).json({ status: 'db_unavailable' });
    }
  });
  app.get('/metrics', obs.metricsHandler);

  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: authRateLimit,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Trop de tentatives, réessayez plus tard' },
  });

  app.use('/api/auth', authLimiter, authRouter({ pool, jwtSecret }));
  const guard = requireAuth(jwtSecret);
  app.use('/api/tasks', guard, tasksRouter({ pool }));
  app.use('/api/stats', guard, statsRouter({ pool }));

  app.use((_req, res) => res.status(404).json({ error: 'Route introuvable' }));

  // eslint-disable-next-line no-unused-vars
  app.use((err, _req, res, _next) => {
    if (err.type === 'entity.parse.failed') {
      return res.status(400).json({ error: 'JSON invalide' });
    }
    console.error(
      JSON.stringify({ ts: new Date().toISOString(), level: 'error', msg: err.message, stack: err.stack })
    );
    res.status(500).json({ error: 'Erreur interne du serveur' });
  });

  return app;
}

module.exports = { createApp };
