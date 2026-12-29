import { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from '../api.js';
import TaskCard from '../components/TaskCard.jsx';
import TaskModal from '../components/TaskModal.jsx';
import { PRIORITIES, PRIORITY_LABEL, STATUSES, STATUS_LABEL } from '../constants.js';

export default function Tasks() {
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [priority, setPriority] = useState('');
  const [modal, setModal] = useState(null); // null | { task? }

  const load = useCallback(async () => {
    try {
      setTasks(await api.listTasks());
      setError('');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tasks.filter(
      (t) =>
        (!priority || t.priority === priority) &&
        (!q || t.title.toLowerCase().includes(q) || t.description.toLowerCase().includes(q))
    );
  }, [tasks, search, priority]);

  async function save(data) {
    if (modal.task) {
      const updated = await api.updateTask(modal.task.id, data);
      setTasks((ts) => ts.map((t) => (t.id === updated.id ? updated : t)));
    } else {
      const created = await api.createTask(data);
      setTasks((ts) => [created, ...ts]);
    }
    setModal(null);
  }

  async function move(task, status) {
    const previous = tasks;
    setTasks((ts) => ts.map((t) => (t.id === task.id ? { ...t, status } : t)));
    try {
      await api.updateTask(task.id, { status });
    } catch (err) {
      setTasks(previous);
      setError(err.message);
    }
  }

  async function remove(task) {
    if (!window.confirm(`Supprimer « ${task.title} » ? Cette action est définitive.`)) return;
    try {
      await api.deleteTask(task.id);
      setTasks((ts) => ts.filter((t) => t.id !== task.id));
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <>
      <div className="page-head">
        <h1>Mes tâches</h1>
        <button className="btn btn-primary" onClick={() => setModal({})}>Nouvelle tâche</button>
      </div>

      <div className="filters">
        <input
          type="search"
          placeholder="Rechercher une tâche"
          aria-label="Rechercher une tâche"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select aria-label="Filtrer par priorité" value={priority} onChange={(e) => setPriority(e.target.value)}>
          <option value="">Toutes les priorités</option>
          {PRIORITIES.map((p) => <option key={p} value={p}>{PRIORITY_LABEL[p]}</option>)}
        </select>
      </div>

      {error && <p className="alert" role="alert">{error}</p>}
      {loading ? (
        <p className="muted">Chargement…</p>
      ) : tasks.length === 0 ? (
        <div className="empty">
          <h2>Aucune tâche pour l’instant</h2>
          <p>Ajoutez votre première tâche pour commencer à suivre votre avancement.</p>
          <button className="btn btn-primary" onClick={() => setModal({})}>Créer une tâche</button>
        </div>
      ) : (
        <div className="board">
          {STATUSES.map((status) => {
            const col = visible.filter((t) => t.status === status);
            return (
              <section key={status} className={`lane lane-${status}`} aria-label={STATUS_LABEL[status]}>
                <header>
                  <span className={`dot s-${status}`} />
                  <h2>{STATUS_LABEL[status]}</h2>
                  <span className="count">{col.length}</span>
                </header>
                {col.length === 0 && <p className="lane-empty">Rien ici.</p>}
                {col.map((t) => (
                  <TaskCard key={t.id} task={t} onMove={move} onEdit={(task) => setModal({ task })} onDelete={remove} />
                ))}
              </section>
            );
          })}
        </div>
      )}

      {modal && <TaskModal task={modal.task} onClose={() => setModal(null)} onSave={save} />}
    </>
  );
}
