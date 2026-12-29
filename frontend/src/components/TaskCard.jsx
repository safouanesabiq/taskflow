import { PRIORITY_LABEL, STATUSES, STATUS_LABEL, formatDate, isOverdue } from '../constants.js';

export default function TaskCard({ task, onMove, onEdit, onDelete }) {
  const overdue = isOverdue(task);
  return (
    <article className={`card p-${task.priority}`}>
      <h3>{task.title}</h3>
      {task.description && <p className="card-desc">{task.description}</p>}
      <div className="card-meta">
        <span className={`prio prio-${task.priority}`}>{PRIORITY_LABEL[task.priority]}</span>
        {task.dueDate && (
          <span className={overdue ? 'due overdue' : 'due'}>
            {overdue ? 'En retard · ' : 'Pour le '}
            {formatDate(task.dueDate)}
          </span>
        )}
      </div>
      <div className="card-actions">
        <select
          aria-label={`Statut de « ${task.title} »`}
          value={task.status}
          onChange={(e) => onMove(task, e.target.value)}
        >
          {STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
        </select>
        <button className="btn btn-ghost btn-sm" onClick={() => onEdit(task)}>Modifier</button>
        <button className="btn btn-ghost btn-sm danger" onClick={() => onDelete(task)}>Supprimer</button>
      </div>
    </article>
  );
}
