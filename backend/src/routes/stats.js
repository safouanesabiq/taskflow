const { Router } = require('express');

function statsRouter({ pool }) {
  const router = Router();

  router.get('/', async (req, res, next) => {
    try {
      const uid = [req.user.id];
      const [byStatus, byPriority, overdue] = await Promise.all([
        pool.query('SELECT status, COUNT(*) AS n FROM tasks WHERE user_id = $1 GROUP BY status', uid),
        pool.query('SELECT priority, COUNT(*) AS n FROM tasks WHERE user_id = $1 GROUP BY priority', uid),
        pool.query(
          `SELECT COUNT(*) AS n FROM tasks
           WHERE user_id = $1 AND status <> 'done' AND due_date < CURRENT_DATE`,
          uid
        ),
      ]);

      const statuses = { todo: 0, in_progress: 0, done: 0 };
      byStatus.rows.forEach((r) => (statuses[r.status] = Number(r.n)));
      const priorities = { low: 0, medium: 0, high: 0 };
      byPriority.rows.forEach((r) => (priorities[r.priority] = Number(r.n)));

      const total = statuses.todo + statuses.in_progress + statuses.done;
      res.json({
        total,
        byStatus: statuses,
        byPriority: priorities,
        overdue: Number(overdue.rows[0].n),
        completionRate: total ? Math.round((statuses.done / total) * 100) : 0,
      });
    } catch (err) {
      next(err);
    }
  });

  return router;
}

module.exports = { statsRouter };
