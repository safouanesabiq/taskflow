import { Navigate, NavLink, Outlet, Route, Routes } from 'react-router-dom';
import { useAuth } from './auth.jsx';
import AuthPage from './pages/AuthPage.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Tasks from './pages/Tasks.jsx';

function Logo() {
  return (
    <span className="logo" aria-label="TaskFlow">
      <svg width="26" height="26" viewBox="0 0 32 32" aria-hidden="true">
        <rect width="32" height="32" rx="7" fill="#0E1B2C" />
        <path d="M8 17l5 5 11-12" fill="none" stroke="#00A89D" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      TaskFlow
    </span>
  );
}

function Shell() {
  const { user, logout } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  return (
    <>
      <header className="topbar">
        <div className="topbar-inner">
          <Logo />
          <nav aria-label="Navigation principale">
            <NavLink to="/" end>Tableau de bord</NavLink>
            <NavLink to="/tasks">Mes tâches</NavLink>
          </nav>
          <div className="user">
            <span className="user-name">{user.name}</span>
            <button className="btn btn-ghost" onClick={logout}>Se déconnecter</button>
          </div>
        </div>
      </header>
      <main className="page">
        <Outlet />
      </main>
    </>
  );
}

export default function App() {
  const { user } = useAuth();
  return (
    <Routes>
      <Route path="/login" element={user ? <Navigate to="/" replace /> : <AuthPage mode="login" Logo={Logo} />} />
      <Route path="/register" element={user ? <Navigate to="/" replace /> : <AuthPage mode="register" Logo={Logo} />} />
      <Route element={<Shell />}>
        <Route index element={<Dashboard />} />
        <Route path="tasks" element={<Tasks />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
