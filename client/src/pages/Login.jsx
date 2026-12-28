import { useState } from 'react';
import { useAuth } from '../auth/AuthContext.jsx';
import Field from '../components/Field.jsx';

export default function Login() {
  const { login, notice } = useAuth();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const onSubmit = async (event) => {
    event.preventDefault();
    if (!username.trim() || !password) return setError('Enter your username and password');
    setBusy(true);
    setError('');
    try {
      await login(username, password);
    } catch (failure) {
      setError(failure.message);
      setPassword('');
      setBusy(false);
    }
  };

  return (
    <div className="login">
      <form className="card" onSubmit={onSubmit} noValidate>
        <h1>Hospital Management System</h1>
        {notice && !error && <p className="notice">{notice}</p>}
        {error && (
          <p className="alert" role="alert">
            {error}
          </p>
        )}
        <Field label="Username">
          <input value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" autoFocus />
        </Field>
        <Field label="Password">
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
          />
        </Field>
        <button disabled={busy}>{busy ? 'Signing in…' : 'Login'}</button>
      </form>
    </div>
  );
}
