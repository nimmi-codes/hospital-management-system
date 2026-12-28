import { api } from '../api.js';
import FormModal from './FormModal.jsx';

// Confirms deactivating or reactivating a record.
export default function ActiveToggle({ path, name, active, warning, onSaved, onClose }) {
  const verb = active ? 'Deactivate' : 'Activate';
  const save = async () => {
    await api(path, { method: 'PATCH', body: { active: !active } });
    onSaved(`${name} ${active ? 'deactivated' : 'activated'}.`);
  };

  return (
    <FormModal title={`${verb} ${name}?`} submitLabel={verb} onSubmit={save} onClose={onClose}>
      {() => <p>{active ? warning : 'It can be used again.'}</p>}
    </FormModal>
  );
}

export const StatusBadge = ({ active }) => (
  <span className={active ? 'badge' : 'badge off'}>{active ? 'Active' : 'Deactivated'}</span>
);
