import { useEffect, useRef, useState } from 'react';
import { PRIORITIES, PRIORITY_LABEL, STATUSES, STATUS_LABEL } from '../constants.js';

export default function TaskModal({ task, onClose, onSave }) {
  const [form, setForm] = useState({
    title: task?.title || '',
    description: task?.description || '',
    status: task?.status || 'todo',
    priority: task?.priority || 'medium',
    dueDate: task?.dueDate || '',
  });
  const [error, setError] = useState('');
  const [fields, setFields] = useState({});
  const [busy, setBusy] = useState(false);
  const titleRef = useRef(null);

  useEffect(() => {
    titleRef.current?.focus();
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    setFields({});
    try {
      await onSave({ ...form, dueDate: form.dueDate || null });
    } catch (err) {
      setError(err.message);
      setFields(err.details || {});
      setBusy(false);
    }
  }

  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <form className="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" onSubmit={submit} noValidate>
        <h2 id="modal-title">{task ? 'Modifier la tâche' : 'Nouvelle tâche'}</h2>
        {error && <p className="alert" role="alert">{error}</p>}

        <label>
          Titre
          <input ref={titleRef} value={form.title} onChange={set('title')} maxLength={120} required />
          {fields.title && <span className="field-error">{fields.title}</span>}
        </label>
        <label>
          Description
          <textarea rows={3} value={form.description} onChange={set('description')} maxLength={2000} />
        </label>
        <div className="row">
          <label>
            Statut
            <select value={form.status} onChange={set('status')}>
              {STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
            </select>
          </label>
          <label>
            Priorité
            <select value={form.priority} onChange={set('priority')}>
              {PRIORITIES.map((p) => <option key={p} value={p}>{PRIORITY_LABEL[p]}</option>)}
            </select>
          </label>
          <label>
            Échéance
            <input type="date" value={form.dueDate} onChange={set('dueDate')} />
          </label>
        </div>

        <div className="modal-actions">
          <button type="button" className="btn btn-ghost" onClick={onClose}>Annuler</button>
          <button className="btn btn-primary" disabled={busy}>
            {busy ? 'Enregistrement…' : task ? 'Enregistrer' : 'Créer la tâche'}
          </button>
        </div>
      </form>
    </div>
  );
}
