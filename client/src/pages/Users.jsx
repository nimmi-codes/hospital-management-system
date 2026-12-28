import { useCallback, useEffect, useState } from 'react';
import { api } from '../api.js';
import { useAuth } from '../auth/AuthContext.jsx';
import Field from '../components/Field.jsx';
import Modal from '../components/Modal.jsx';
import Pagination from '../components/Pagination.jsx';
import { Empty, ErrorState, Loading } from '../components/States.jsx';
import { useList } from '../components/useList.js';

// A form in a dialog that shows the server's validation errors.
function FormModal({ title, submitLabel, onSubmit, onClose, children }) {
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setErrors({});
    try {
      await onSubmit();
    } catch (failure) {
      setErrors({ form: failure.message, ...failure.fields });
      setBusy(false);
    }
  };

  return (
    <Modal title={title} onClose={onClose}>
      <form onSubmit={submit} noValidate>
        {errors.form && (
          <p className="alert" role="alert">
            {errors.form}
          </p>
        )}
        {children(errors)}
        <div className="actions">
          <button type="button" className="secondary" onClick={onClose}>
            Cancel
          </button>
          <button disabled={busy}>{busy ? 'Saving…' : submitLabel}</button>
        </div>
      </form>
    </Modal>
  );
}

function UserForm({ user, roles, isSelf, onSaved, onClose }) {
  const [form, setForm] = useState({
    username: '',
    fullName: user?.fullName ?? '',
    role: user?.role.key ?? '',
    password: '',
  });
  const set = (name) => (e) => setForm({ ...form, [name]: e.target.value });

  const save = async () => {
    const { username, fullName, role, password } = form;
    if (user) {
      await api(`/users/${user.id}`, { method: 'PATCH', body: { fullName, role } });
    } else {
      await api('/users', { method: 'POST', body: { username, fullName, role, password } });
    }
    onSaved(user ? 'User updated.' : 'User created. They must change the password at first login.');
  };

  return (
    <FormModal title={user ? `Edit ${user.username}` : 'New user'} submitLabel="Save" onSubmit={save} onClose={onClose}>
      {(errors) => (
        <>
          {!user && (
            <Field label="Username" error={errors.username}>
              <input value={form.username} onChange={set('username')} autoComplete="off" />
            </Field>
          )}
          <Field label="Full name" error={errors.fullName}>
            <input value={form.fullName} onChange={set('fullName')} />
          </Field>
          <Field label="Role" error={errors.role} hint={isSelf ? 'You cannot change your own role.' : null}>
            <select value={form.role} onChange={set('role')} disabled={isSelf}>
              <option value="">Choose a role</option>
              {roles.map((role) => (
                <option key={role.key} value={role.key}>
                  {role.name}
                </option>
              ))}
            </select>
          </Field>
          {!user && (
            <Field label="Temporary password" error={errors.password} hint="At least 8 characters, with a letter and a number.">
              <input type="password" value={form.password} onChange={set('password')} autoComplete="new-password" />
            </Field>
          )}
        </>
      )}
    </FormModal>
  );
}

function ResetPasswordForm({ user, onSaved, onClose }) {
  const [password, setPassword] = useState('');
  const save = async () => {
    await api(`/users/${user.id}/reset-password`, { method: 'POST', body: { password } });
    onSaved(`Password reset. ${user.username} must change it at next login.`);
  };

  return (
    <FormModal title={`Reset password for ${user.username}`} submitLabel="Reset password" onSubmit={save} onClose={onClose}>
      {(errors) => (
        <Field label="Temporary password" error={errors.password} hint="At least 8 characters, with a letter and a number.">
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" />
        </Field>
      )}
    </FormModal>
  );
}

function ActiveForm({ user, onSaved, onClose }) {
  const verb = user.active ? 'Deactivate' : 'Activate';
  const save = async () => {
    await api(`/users/${user.id}`, { method: 'PATCH', body: { active: !user.active } });
    onSaved(`${user.username} ${user.active ? 'deactivated' : 'activated'}.`);
  };

  return (
    <FormModal title={`${verb} ${user.username}?`} submitLabel={verb} onSubmit={save} onClose={onClose}>
      {() => (
        <p>
          {user.active
            ? 'They will be signed out and will not be able to log in.'
            : 'They will be able to log in again.'}
        </p>
      )}
    </FormModal>
  );
}

export default function Users() {
  const me = useAuth().user;
  const list = useList('/users');
  const [roles, setRoles] = useState({ loading: true, items: [] });
  const [dialog, setDialog] = useState(null);
  const [message, setMessage] = useState('');

  const loadRoles = useCallback(() => {
    setRoles({ loading: true, items: [] });
    api('/roles')
      .then(({ items }) => setRoles({ items }))
      .catch((error) => setRoles({ error: error.message, items: [] }));
  }, []);
  useEffect(loadRoles, [loadRoles]);

  const open = (type, user) => {
    setMessage('');
    setDialog({ type, user });
  };
  const close = () => setDialog(null);
  const saved = (text) => {
    close();
    setMessage(text);
    list.reload();
  };

  return (
    <>
      <div className="page-header">
        <h1>Users</h1>
        <button onClick={() => open('edit')} disabled={!roles.items.length}>
          New user
        </button>
      </div>
      {message && <p className="success" role="status">{message}</p>}
      {roles.error && <ErrorState message={roles.error} onRetry={loadRoles} />}
      <input
        className="search"
        type="search"
        placeholder="Search by name or username"
        aria-label="Search users"
        value={list.search}
        onChange={(e) => list.setSearch(e.target.value)}
      />

      {list.error ? (
        <ErrorState message={list.error} onRetry={list.reload} />
      ) : list.loading ? (
        <Loading />
      ) : list.data.items.length === 0 ? (
        <Empty>No users found.</Empty>
      ) : (
        <>
          <table>
            <thead>
              <tr>
                <th>Username</th>
                <th>Full name</th>
                <th>Role</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {list.data.items.map((user) => (
                <tr key={user.id}>
                  <td data-label="Username">{user.username}</td>
                  <td data-label="Full name">{user.fullName}</td>
                  <td data-label="Role">{user.role.name}</td>
                  <td data-label="Status">
                    <span className={user.active ? 'badge' : 'badge off'}>{user.active ? 'Active' : 'Deactivated'}</span>
                  </td>
                  <td data-label="Actions">
                    <div className="row-actions">
                      <button className="secondary" onClick={() => open('edit', user)} disabled={!roles.items.length}>
                        Edit
                      </button>
                      {user.id !== me.id && (
                        <>
                          <button className="secondary" onClick={() => open('reset', user)}>
                            Reset password
                          </button>
                          <button className="secondary" onClick={() => open('active', user)}>
                            {user.active ? 'Deactivate' : 'Activate'}
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <Pagination {...list.data} onChange={list.setPage} />
        </>
      )}

      {dialog?.type === 'edit' && (
        <UserForm user={dialog.user} roles={roles.items} isSelf={dialog.user?.id === me.id} onSaved={saved} onClose={close} />
      )}
      {dialog?.type === 'reset' && <ResetPasswordForm user={dialog.user} onSaved={saved} onClose={close} />}
      {dialog?.type === 'active' && <ActiveForm user={dialog.user} onSaved={saved} onClose={close} />}
    </>
  );
}
