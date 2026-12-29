const fs = require('fs');
const path = require('path');
const { Pool, types } = require('pg');
const { createApp } = require('./app');

// DATE (oid 1082) renvoyé en chaîne 'AAAA-MM-JJ' (évite les décalages de fuseau)
types.setTypeParser(1082, (v) => v);

const PORT = Number(process.env.PORT || 3000);
const DATABASE_URL = process.env.DATABASE_URL;
const JWT_SECRET = process.env.JWT_SECRET;

if (!DATABASE_URL) throw new Error('DATABASE_URL manquant');
if (!JWT_SECRET || JWT_SECRET.length < 16) {
  throw new Error('JWT_SECRET manquant ou trop court (16 caractères minimum)');
}

const log = (level, msg, extra = {}) =>
  console.log(JSON.stringify({ ts: new Date().toISOString(), level, msg, ...extra }));

async function initSchema(pool, attempts = 15) {
  const sql = fs.readFileSync(path.join(__dirname, 'db', 'schema.sql'), 'utf8');
  for (let i = 1; i <= attempts; i++) {
    try {
      await pool.query(sql);
      log('info', 'schéma de base de données prêt');
      return;
    } catch (err) {
      log('warn', `base indisponible (${i}/${attempts}) : ${err.message}`);
      await new Promise((r) => setTimeout(r, 2000));
    }
  }
  throw new Error('Impossible de joindre la base de données');
}

async function main() {
  const pool = new Pool({ connectionString: DATABASE_URL, max: 10 });
  await initSchema(pool);

  const app = createApp({ pool, jwtSecret: JWT_SECRET, corsOrigin: process.env.CORS_ORIGIN });
  const server = app.listen(PORT, () => log('info', `API TaskFlow à l'écoute sur :${PORT}`));

  const shutdown = (signal) => {
    log('info', `${signal} reçu, arrêt propre`);
    server.close(async () => {
      await pool.end();
      process.exit(0);
    });
  };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

main().catch((err) => {
  log('error', err.message);
  process.exit(1);
});
