import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import { PRIORITIES, PRIORITY_LABEL, STATUSES, STATUS_LABEL, formatDate, isOverdue } from '../constants.js';

const PRIO_ORDER = { high: 0, medium: 1, low: 2 };

export default function Dashboard() {
  const { user } = useAuth();
  const [stats, setStats] = useState(null);
  const [next, setNext] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([api.stats(), api.listTasks()])
      .then(([s, tasks]) => {
        setStats(s);
        setNext(
          tasks
            .filter((t) => t.status !== 'done')
            .sort((a, b) => PRIO_ORDER[a.priority] - PRIO_ORDER[b.priority] || (a.dueDate || '9999').localeCompare(b.dueDate || '9999'))
            .slice(0, 5)
        );
      })
      .catch((err) => setError(err.message));
  }, []);

  const firstName = user.name.split(' ')[0];
  if (error) return <p className="alert" role="alert">{error}</p>;
  if (!stats) return <p className="muted">Chargement…</p>;

  if (stats.total === 0) {
    return (
      <div className="empty">
        <h1>Bonjour {firstName}</h1>
        <p>Votre tableau de bord se remplira dès que vous aurez créé des tâches.</p>
        <Link className="btn btn-primary" to="/tasks">Créer ma première tâche</Link>
      </div>
    );
  }

  const pct = (n) => (stats.total ? (n / stats.total) * 100 : 0);
  const maxPrio = Math.max(1, ...PRIORITIES.map((p) => stats.byPriority[p]));

  return (
    <>
      <div className="page-head">
        <h1>Bonjour {firstName}</h1>
        <Link className="btn btn-primary" to="/tasks">Gérer mes tâches</Link>
      </div>

      <section className="flow" aria-label="Répartition des tâches par statut">
        <div className="flow-bar" role="img" aria-label={STATUSES.map((s) => `${STATUS_LABEL[s]} : ${stats.byStatus[s]}`).join(', ')}>
          {STATUSES.map((s) =>
            stats.byStatus[s] > 0 ? <span key={s} className={`seg s-${s}`} style={{ width: `${pct(stats.byStatus[s])}%` }} /> : null
          )}
        </div>
        <ul className="flow-legend">
          {STATUSES.map((s) => (
            <li key={s}>
              <span className={`dot s-${s}`} />
              <strong>{stats.byStatus[s]}</strong> {STATUS_LABEL[s].toLowerCase()}
            </li>
          ))}
        </ul>
      </section>

      <section className="figures">
        <div><strong>{stats.total}</strong><span>tâches au total</span></div>
        <div><strong>{stats.completionRate} %</strong><span>terminées</span></div>
        <div className={stats.overdue ? 'warn' : ''}><strong>{stats.overdue}</strong><span>en retard</span></div>
      </section>

      <div className="two-col">
        <section className="panel">
          <h2>À traiter en premier</h2>
          {next.length === 0 ? (
            <p className="muted">Tout est terminé. Bien joué.</p>
          ) : (
            <ul className="next-list">
              {next.map((t) => (
                <li key={t.id}>
                  <span className={`prio prio-${t.priority}`}>{PRIORITY_LABEL[t.priority]}</span>
                  <span className="next-title">{t.title}</span>
                  {t.dueDate && <span className={isOverdue(t) ? 'due overdue' : 'due'}>{formatDate(t.dueDate)}</span>}
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="panel">
          <h2>Par priorité</h2>
          <ul className="bars">
            {PRIORITIES.slice().reverse().map((p) => (
              <li key={p}>
                <span>{PRIORITY_LABEL[p]}</span>
                <div className="bar-track"><div className={`bar-fill prio-bg-${p}`} style={{ width: `${(stats.byPriority[p] / maxPrio) * 100}%` }} /></div>
                <b>{stats.byPriority[p]}</b>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}
