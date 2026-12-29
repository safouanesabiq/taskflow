import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth.jsx';

export default function AuthPage({ mode, Logo }) {
  const { login, register } = useAuth();
  const isLogin = mode === 'login';
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [fields, setFields] = useState({});
  const [busy, setBusy] = useState(false);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    setFields({});
    try {
      if (isLogin) await login({ email: form.email, password: form.password });
      else await register(form);
    } catch (err) {
      setError(err.message);
      setFields(err.details || {});
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth">
      <section className="auth-aside" aria-hidden="true">
        <Logo />
        <p className="auth-pitch">Chaque tâche avance d’une colonne à la suivante, jusqu’à « Terminé ».</p>
        <div className="mini-board">
          <div><span className="dot s-todo" />À faire<b>4</b></div>
          <div><span className="dot s-in_progress" />En cours<b>2</b></div>
          <div><span className="dot s-done" />Terminé<b>9</b></div>
        </div>
      </section>

      <form className="auth-card" onSubmit={submit} noValidate>
        <h1>{isLogin ? 'Connexion' : 'Créer un compte'}</h1>
        {error && <p className="alert" role="alert">{error}</p>}

        {!isLogin && (
          <label>
            Nom
            <input value={form.name} onChange={set('name')} autoComplete="name" required />
            {fields.name && <span className="field-error">{fields.name}</span>}
          </label>
        )}
        <label>
          Email
          <input type="email" value={form.email} onChange={set('email')} autoComplete="email" required />
          {fields.email && <span className="field-error">{fields.email}</span>}
        </label>
        <label>
          Mot de passe
          <input
            type="password"
            value={form.password}
            onChange={set('password')}
            autoComplete={isLogin ? 'current-password' : 'new-password'}
            required
          />
          {fields.password && <span className="field-error">{fields.password}</span>}
          {!isLogin && !fields.password && <span className="hint">8 caractères minimum</span>}
        </label>

        <button className="btn btn-primary" disabled={busy}>
          {busy ? 'Un instant…' : isLogin ? 'Se connecter' : 'Créer mon compte'}
        </button>
        <p className="switch">
          {isLogin ? (
            <>Pas encore de compte ? <Link to="/register">Créer un compte</Link></>
          ) : (
            <>Déjà inscrit ? <Link to="/login">Se connecter</Link></>
          )}
        </p>
      </form>
    </div>
  );
}
