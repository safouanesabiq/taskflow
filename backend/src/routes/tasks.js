const { Router } = require('express');
const { z } = require('zod');
const { validate } = require('../middleware/validate');

const STATUSES = ['todo', 'in_progress', 'done'];
const PRIORITIES = ['low', 'medium', 'high'];

const taskSchema = z.object({
  title: z.string().trim().min(1, 'Titre requis').max(120, '120 caractères maximum'),
  description: z.string().max(2000).default(''),
  status: z.enum(STATUSES).default('todo'),
  priority: z.enum(PRIORITIES).default('medium'),
  dueDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Format attendu : AAAA-MM-JJ')
    .nullable()
    .optional(),
});
const updateSchema = taskSchema
  .partial()
  .refine((o) => Object.keys(o).length > 0, { message: 'Aucun champ à modifier' });

const COLUMN = {
  title: 'title',
  description: 'description',
  status: 'status',
  priority: 'priority',
  dueDate: 'due_date',
};

function toDateString(v) {
  if (!v) return null;
  return v instanceof Date ? v.toISOString().slice(0, 10) : String(v).slice(0, 10);
}

function toTask(r) {
  return {
    id: r.id,
    title: r.title,
    description: r.description,
    status: r.status,
    priority: r.priority,
    dueDate: toDateString(r.due_date),
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

function tasksRouter({ pool }) {
  const router = Router();

  router.param('id', (req, res, next, value) => {
    const id = Number(value);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(404).json({ error: 'Tâche introuvable' });
    }
    req.taskId = id;
    next();
  });

  router.get('/', async (req, res, next) => {
    try {
      const params = [req.user.id];
      let sql = 'SELECT * FROM tasks WHERE user_id = $1';
      const { status, priority, q } = req.query;
      if (STATUSES.includes(status)) {
        params.push(status);
        sql += ` AND status = $${params.length}`;
      }
      if (PRIORITIES.includes(priority)) {
        params.push(priority);
        sql += ` AND priority = $${params.length}`;
      }
      if (typeof q === 'string' && q.trim()) {
        params.push(`%${q.trim()}%`);
        sql += ` AND (title ILIKE $${params.length} OR description ILIKE $${params.length})`;
      }
      sql += ' ORDER BY created_at DESC, id DESC';
      const { rows } = await pool.query(sql, params);
      res.json(rows.map(toTask));
    } catch (err) {
      next(err);
    }
  });

  router.post('/', validate(taskSchema), async (req, res, next) => {
    try {
      const t = req.body;
      const { rows } = await pool.query(
        `INSERT INTO tasks (user_id, title, description, status, priority, due_date)
         VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
        [req.user.id, t.title, t.description, t.status, t.priority, t.dueDate || null]
      );
      res.status(201).json(toTask(rows[0]));
    } catch (err) {
      next(err);
    }
  });

  router.get('/:id', async (req, res, next) => {
    try {
      const { rows } = await pool.query(
        'SELECT * FROM tasks WHERE id = $1 AND user_id = $2',
        [req.taskId, req.user.id]
      );
      if (!rows[0]) return res.status(404).json({ error: 'Tâche introuvable' });
      res.json(toTask(rows[0]));
    } catch (err) {
      next(err);
    }
  });

  router.put('/:id', validate(updateSchema), async (req, res, next) => {
    try {
      const sets = [];
      const params = [];
      for (const [key, value] of Object.entries(req.body)) {
        params.push(key === 'dueDate' ? value || null : value);
        sets.push(`${COLUMN[key]} = $${params.length}`);
      }
      sets.push('updated_at = now()');
      params.push(req.taskId, req.user.id);
      const { rows } = await pool.query(
        `UPDATE tasks SET ${sets.join(', ')}
         WHERE id = $${params.length - 1} AND user_id = $${params.length} RETURNING *`,
        params
      );
      if (!rows[0]) return res.status(404).json({ error: 'Tâche introuvable' });
      res.json(toTask(rows[0]));
    } catch (err) {
      next(err);
    }
  });

  router.delete('/:id', async (req, res, next) => {
    try {
      const { rowCount } = await pool.query(
        'DELETE FROM tasks WHERE id = $1 AND user_id = $2',
        [req.taskId, req.user.id]
      );
      if (!rowCount) return res.status(404).json({ error: 'Tâche introuvable' });
      res.status(204).end();
    } catch (err) {
      next(err);
    }
  });

  return router;
}

module.exports = { tasksRouter };
