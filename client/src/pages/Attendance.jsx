import { useState } from 'react';
import { api } from '../api.js';
import { useAuth } from '../auth/AuthContext.jsx';
import Field from '../components/Field.jsx';
import FormModal from '../components/FormModal.jsx';
import Picker, { employeeOption } from '../components/Picker.jsx';
import ResourcePage from '../components/ResourcePage.jsx';
import { useForm } from '../components/useForm.js';
import { capitalise, todayIn } from '../format.js';

const STATUSES = ['present', 'absent', 'leave'];

function AttendanceForm({ item, onSaved, onClose }) {
  const { timezone } = useAuth();
  const today = todayIn(timezone);
  const { form, set, bind } = useForm({ employeeId: '', date: today, status: item?.status ?? 'present' });

  const save = async () => {
    if (item) await api(`/attendance/${item.id}`, { method: 'PATCH', body: { status: form.status } });
    else await api('/attendance', { method: 'POST', body: form });
    onSaved(item ? 'Attendance updated.' : 'Attendance recorded.');
  };

  return (
    <FormModal
      title={item ? `${item.employee.fullName}, ${item.date}` : 'Record attendance'}
      onSubmit={save}
      onClose={onClose}
    >
      {(errors) => (
        <>
          {!item && (
            <>
              <Picker
                label="Employee"
                path="/employees"
                toOption={employeeOption}
                value={form.employeeId}
                onChange={(id) => set('employeeId', id)}
                error={errors.employeeId}
              />
              <Field label="Date" error={errors.date}>
                <input type="date" max={today} {...bind('date')} />
              </Field>
            </>
          )}
          <Field label="Status" error={errors.status}>
            <select {...bind('status')}>
              {STATUSES.map((status) => (
                <option key={status} value={status}>
                  {capitalise(status)}
                </option>
              ))}
            </select>
          </Field>
        </>
      )}
    </FormModal>
  );
}

export default function Attendance() {
  const [date, setDate] = useState('');

  return (
    <ResourcePage
      title="Attendance"
      path="/attendance"
      newLabel="Record attendance"
      searchPlaceholder="Search by employee name or number"
      filters={{ date }}
      filterControls={(resetPage) => (
        <input
          type="date"
          aria-label="Filter by date"
          value={date}
          onChange={(e) => {
            resetPage();
            setDate(e.target.value);
          }}
        />
      )}
      columns={[
        { label: 'Date', render: (a) => a.date },
        { label: 'Employee', render: (a) => `${a.employee.fullName} (${a.employee.employeeNumber})` },
        { label: 'Status', render: (a) => capitalise(a.status) },
      ]}
      rowActions={(item, open) => (
        <button className="secondary" onClick={() => open('edit', item)}>
          Edit
        </button>
      )}
      renderDialog={({ item }, onSaved, onClose) => (
        <AttendanceForm item={item} onSaved={onSaved} onClose={onClose} />
      )}
    />
  );
}
