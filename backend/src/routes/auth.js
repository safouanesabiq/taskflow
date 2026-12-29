const { Router } = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { z } = require('zod');
const { validate } = require('../middleware/validate');

const registerSchema = z.object({
  name: z.string().trim().min(2, 'Au moins 2 caractères').max(80),
  email: z.string().trim().toLowerCase().email('Email invalide').max(255),
  password: z.string().min(8, 'Au moins 8 caractères').max(72),
});

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Email invalide'),
  password: z.string().min(1, 'Mot de passe requis'),
});

// Hash factice : on compare toujours un mot de passe, même si l'email n'existe pas
const DUMMY_HASH = bcrypt.hashSync('taskflow-dummy', 10);

function authRouter({ pool, jwtSecret }) {
  const router = Router();

  const sign = (user) =>
    jwt.sign({ sub: user.id, email: user.email }, jwtSecret, { expiresIn: '8h' });
  const publicUser = (u) => ({ id: u.id, name: u.name, email: u.email });

  router.post('/register', validate(registerSchema), async (req, res, next) => {
    try {
      const { name, email, password } = req.body;
      const hash = await bcrypt.hash(password, 10);
      const { rows } = await pool.query(
        'INSERT INTO users (name, email, password_hash) VALUES ($1, $2, $3) RETURNING id, name, email',
        [name, email, hash]
      );
      res.status(201).json({ token: sign(rows[0]), user: publicUser(rows[0]) });
    } catch (err) {
      if (err.code === '23505') {
        return res.status(409).json({ error: 'Cet email est déjà utilisé' });
      }
      next(err);
    }
  });

  router.post('/login', validate(loginSchema), async (req, res, next) => {
    try {
      const { email, password } = req.body;
      const { rows } = await pool.query(
        'SELECT id, name, email, password_hash FROM users WHERE email = $1',
        [email]
      );
      const user = rows[0];
      const ok = await bcrypt.compare(password, user ? user.password_hash : DUMMY_HASH);
      if (!user || !ok) {
        return res.status(401).json({ error: 'Email ou mot de passe incorrect' });
      }
      res.json({ token: sign(user), user: publicUser(user) });
    } catch (err) {
      next(err);
    }
  });

  return router;
}

module.exports = { authRouter };
