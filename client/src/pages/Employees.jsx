import { api } from '../api.js';
import ActiveToggle, { StatusBadge } from '../components/ActiveToggle.jsx';
import Field from '../components/Field.jsx';
import FormModal from '../components/FormModal.jsx';
import Picker, { departmentOption } from '../components/Picker.jsx';
import ResourcePage from '../components/ResourcePage.jsx';
import { useForm } from '../components/useForm.js';

const userOption = (u) => ({ id: u.id, label: `${u.username} (${u.fullName})` });

function EmployeeForm({ item, onSaved, onClose }) {
  const { form, set, bind } = useForm({
    employeeNumber: item?.employeeNumber ?? '',
    fullName: item?.fullName ?? '',
    jobTitle: item?.jobTitle ?? '',
    departmentId: item?.department.id ?? '',
    phone: item?.phone ?? '',
    email: item?.email ?? '',
    userId: item?.user?.id ?? '',
  });

  const save = async () => {
    const body = { ...form, userId: form.userId || null };
    await api(item ? `/employees/${item.id}` : '/employees', { method: item ? 'PATCH' : 'POST', body });
    onSaved(item ? 'Employee updated.' : 'Employee registered.');
  };

  return (
    <FormModal title={item ? 'Edit employee' : 'Register employee'} onSubmit={save} onClose={onClose}>
      {(errors) => (
        <>
          <Field label="Employee number" error={errors.employeeNumber}>
            <input {...bind('employeeNumber')} />
          </Field>
          <Field label="Full name" error={errors.fullName}>
            <input {...bind('fullName')} />
          </Field>
          <Field label="Job title" error={errors.jobTitle}>
            <input {...bind('jobTitle')} />
          </Field>
          <Picker
            label="Department"
            path="/departments"
            toOption={departmentOption}
            value={form.departmentId}
            current={item && departmentOption(item.department)}
            onChange={(id) => set('departmentId', id)}
            error={errors.departmentId}
          />
          <Field label="Phone" error={errors.phone}>
            <input type="tel" {...bind('phone')} />
          </Field>
          <Field label="Email (optional)" error={errors.email}>
            <input type="email" {...bind('email')} />
          </Field>
          <Picker
            label="User account (optional)"
            path="/users"
            toOption={userOption}
            emptyLabel="No account"
            value={form.userId}
            current={item?.user && { id: item.user.id, label: item.user.username }}
            onChange={(id) => set('userId', id)}
            error={errors.userId}
          />
        </>
      )}
    </FormModal>
  );
}

export default function Employees() {
  return (
    <ResourcePage
      title="Employees"
      path="/employees"
      newLabel="Register employee"
      searchPlaceholder="Search by name or number"
      columns={[
        { label: 'Number', render: (e) => e.employeeNumber },
        { label: 'Name', render: (e) => e.fullName },
        { label: 'Job title', render: (e) => e.jobTitle },
        { label: 'Department', render: (e) => e.department.name },
        { label: 'Phone', render: (e) => e.phone },
        { label: 'Account', render: (e) => e.user?.username ?? '—' },
        { label: 'Status', render: (e) => <StatusBadge active={e.active} /> },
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
          <EmployeeForm item={item} onSaved={onSaved} onClose={onClose} />
        ) : (
          <ActiveToggle
            path={`/employees/${item.id}`}
            name={item.fullName}
            active={item.active}
            warning="Their doctor record, if any, is deactivated too. Their user account is not changed; deactivate it under Users."
            onSaved={onSaved}
            onClose={onClose}
          />
        )
      }
    />
  );
}
