const client = require('prom-client');

// Un registre par application : évite les doublons de métriques dans les tests.
function createObservability() {
  const register = new client.Registry();
  client.collectDefaultMetrics({ register });

  const httpDuration = new client.Histogram({
    name: 'http_request_duration_seconds',
    help: 'Durée des requêtes HTTP en secondes',
    labelNames: ['method', 'route', 'status_code'],
    // 0.3 s = objectif de temps de réponse du cahier des charges
    buckets: [0.025, 0.05, 0.1, 0.2, 0.3, 0.5, 1, 2, 5],
    registers: [register],
  });

  const SKIP_LOGS = new Set(['/health', '/ready', '/metrics']);

  function middleware(req, res, next) {
    const start = process.hrtime.bigint();
    res.on('finish', () => {
      const seconds = Number(process.hrtime.bigint() - start) / 1e9;
      const route = req.route ? req.baseUrl + req.route.path : 'unmatched';
      httpDuration.observe(
        { method: req.method, route, status_code: res.statusCode },
        seconds
      );
      if (!SKIP_LOGS.has(req.path) && process.env.NODE_ENV !== 'test') {
        // Logs JSON : faciles à parser plus tard par Loki / Promtail
        console.log(
          JSON.stringify({
            ts: new Date().toISOString(),
            level: res.statusCode >= 500 ? 'error' : 'info',
            msg: 'request',
            method: req.method,
            path: req.path,
            status: res.statusCode,
            durationMs: Math.round(seconds * 1000),
          })
        );
      }
    });
    next();
  }

  async function metricsHandler(_req, res) {
    res.set('Content-Type', register.contentType);
    res.end(await register.metrics());
  }

  return { middleware, metricsHandler };
}

module.exports = { createObservability };
