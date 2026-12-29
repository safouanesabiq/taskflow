const BASE = import.meta.env.VITE_API_URL || '/api';

let token = localStorage.getItem('taskflow_token');
let onUnauthorized = null;

export function setToken(value) {
  token = value;
  if (value) localStorage.setItem('taskflow_token', value);
  else localStorage.removeItem('taskflow_token');
}
export function setUnauthorizedHandler(fn) {
  onUnauthorized = fn;
}

export class ApiError extends Error {
  constructor(message, status, details) {
    super(message);
    this.status = status;
    this.details = details || {};
  }
}

async function request(path, { method = 'GET', body } = {}) {
  let res;
  try {
    res = await fetch(BASE + path, {
      method,
      headers: {
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError('Serveur injoignable. Vérifiez votre connexion.', 0);
  }
  const data = res.status === 204 ? null : await res.json().catch(() => null);
  if (!res.ok) {
    // 401 sur /auth = identifiants faux, pas une session expirée
    if (res.status === 401 && !path.startsWith('/auth') && onUnauthorized) onUnauthorized();
    throw new ApiError(data?.error || 'Une erreur est survenue', res.status, data?.details);
  }
  return data;
}

export const api = {
  login: (body) => request('/auth/login', { method: 'POST', body }),
  register: (body) => request('/auth/register', { method: 'POST', body }),
  listTasks: (params = {}) => {
    const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v)).toString();
    return request('/tasks' + (qs ? `?${qs}` : ''));
  },
  createTask: (body) => request('/tasks', { method: 'POST', body }),
  updateTask: (id, body) => request(`/tasks/${id}`, { method: 'PUT', body }),
  deleteTask: (id) => request(`/tasks/${id}`, { method: 'DELETE' }),
  stats: () => request('/stats'),
};
