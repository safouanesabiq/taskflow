export const STATUSES = ['todo', 'in_progress', 'done'];
export const STATUS_LABEL = { todo: 'À faire', in_progress: 'En cours', done: 'Terminé' };
export const PRIORITIES = ['low', 'medium', 'high'];
export const PRIORITY_LABEL = { low: 'Basse', medium: 'Moyenne', high: 'Haute' };

export function todayString() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function isOverdue(task) {
  return Boolean(task.dueDate) && task.status !== 'done' && task.dueDate < todayString();
}

export function formatDate(iso) {
  if (!iso) return '';
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
}
