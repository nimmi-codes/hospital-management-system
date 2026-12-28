import { api } from '../api.js';
import ActiveToggle, { StatusBadge } from '../components/ActiveToggle.jsx';
import Field from '../components/Field.jsx';
import FormModal from '../components/FormModal.jsx';
import ResourcePage from '../components/ResourcePage.jsx';
import { useForm } from '../components/useForm.js';

function DepartmentForm({ item, onSaved, onClose }) {
  const { form, bind } = useForm({ name: item?.name ?? '', description: item?.description ?? '' });
  const save = async () => {
    await api(item ? `/departments/${item.id}` : '/departments', { method: item ? 'PATCH' : 'POST', body: form });
    onSaved(item ? 'Department updated.' : 'Department added.');
  };

  return (
    <FormModal title={item ? 'Edit department' : 'New department'} onSubmit={save} onClose={onClose}>
      {(errors) => (
        <>
          <Field label="Name" error={errors.name}>
            <input {...bind('name')} />
          </Field>
          <Field label="Description (optional)" error={errors.description}>
            <input {...bind('description')} />
          </Field>
        </>
      )}
    </FormModal>
  );
}

export default function Departments() {
  return (
    <ResourcePage
      title="Departments"
      path="/departments"
      newLabel="New department"
      searchPlaceholder="Search by name"
      columns={[
        { label: 'Name', render: (d) => d.name },
        { label: 'Description', render: (d) => d.description || '—' },
        { label: 'Status', render: (d) => <StatusBadge active={d.active} /> },
      ]}
      rowActions={(item, open) => (
        <>
          <button className="secondary" onClick={() => open('edit', item)}>
            Edit
          </button>
          <button className="secondary" onClick={() => open('active', item)}>
            {item.active ? 'Deactivate' : 'Activate'}
          </button>
        </>
      )}
      renderDialog={({ type, item }, onSaved, onClose) =>
        type === 'edit' ? (
          <DepartmentForm item={item} onSaved={onSaved} onClose={onClose} />
        ) : (
          <ActiveToggle
            path={`/departments/${item.id}`}
            name={item.name}
            active={item.active}
            warning="It can no longer be assigned to staff or doctors. Existing records keep it."
            onSaved={onSaved}
            onClose={onClose}
          />
        )
      }
    />
  );
}
