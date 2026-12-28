import { useState } from 'react';
import { api } from '../api.js';
import { useAuth } from '../auth/AuthContext.jsx';
import Field from '../components/Field.jsx';

const EMPTY = { currentPassword: '', newPassword: '', confirm: '' };

export default function ChangePassword() {
  const { user, signIn } = useAuth();
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  const input = (name, autoComplete) => (
    <input
      type="password"
      autoComplete={autoComplete}
      value={form[name]}
      onChange={(e) => setForm({ ...form, [name]: e.target.value })}
    />
  );

  const onSubmit = async (event) => {
    event.preventDefault();
    setMessage('');
    if (form.newPassword !== form.confirm) return setErrors({ confirm: 'The passwords do not match' });
    setErrors({});
    setBusy(true);
    try {
      const { currentPassword, newPassword } = form;
      signIn(await api('/auth/password', { method: 'POST', body: { currentPassword, newPassword } }));
      setForm(EMPTY);
      setMessage('Your password has been changed.');
    } catch (failure) {
      setErrors(Object.keys(failure.fields ?? {}).length ? failure.fields : { form: failure.message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <h1>Change password</h1>
      {user.mustChangePassword && (
        <p className="notice">You must choose a new password before you can continue.</p>
      )}
      <form className="card narrow" onSubmit={onSubmit} noValidate>
        {errors.form && (
          <p className="alert" role="alert">
            {errors.form}
          </p>
        )}
        {message && <p className="success">{message}</p>}
        <Field label="Current password" error={errors.currentPassword}>
          {input('currentPassword', 'current-password')}
        </Field>
        <Field label="New password" error={errors.newPassword} hint="At least 8 characters, with a letter and a number.">
          {input('newPassword', 'new-password')}
        </Field>
        <Field label="Confirm new password" error={errors.confirm}>
          {input('confirm', 'new-password')}
        </Field>
        <button disabled={busy}>{busy ? 'Saving…' : 'Change password'}</button>
      </form>
    </>
  );
}
