import { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext.jsx';
import { useIdleTimeout } from '../auth/useIdleTimeout.js';

export default function Layout({ pages, children }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState('');
  useIdleTimeout();

  const onLogout = async () => {
    setError('');
    try {
      await logout();
      navigate('/', { replace: true });
    } catch (failure) {
      setError(failure.message);
    }
  };

  return (
    <div className="layout">
      <header className="topbar">
        <button className="secondary" onClick={() => setOpen(!open)} aria-expanded={open}>
          Menu
        </button>
        <strong>HMS</strong>
      </header>
      <aside className={open ? 'sidebar open' : 'sidebar'}>
        <div className="brand">Hospital Management</div>
        <nav onClick={() => setOpen(false)}>
          {pages.filter((page) => page.label).map((page) => (
            <NavLink key={page.path} to={page.path} end={page.path === '/'}>
              {page.label}
            </NavLink>
          ))}
        </nav>
        <div className="account">
          <div>{user.fullName}</div>
          <small>{user.role.name}</small>
          <button className="secondary" onClick={onLogout}>
            Log out
          </button>
          {error && <p className="error-text">{error}</p>}
        </div>
      </aside>
      <main className="content">{children}</main>
    </div>
  );
}
