import { useState } from 'react';
import { api } from '../api.js';
import { useAuth } from '../auth/AuthContext.jsx';
import ActiveToggle, { StatusBadge } from '../components/ActiveToggle.jsx';
import Field from '../components/Field.jsx';
import FormModal from '../components/FormModal.jsx';
import Picker, { departmentOption, employeeOption } from '../components/Picker.jsx';
import ResourcePage from '../components/ResourcePage.jsx';
import { Empty } from '../components/States.jsx';
import { useForm } from '../components/useForm.js';
import { capitalise, formatMoney } from '../format.js';

const DAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];

function DoctorForm({ item, onSaved, onClose }) {
  const { currency } = useAuth();
  const { form, set, bind } = useForm({
    employeeId: '',
    specialization: item?.specialization ?? '',
    departmentId: item?.department.id ?? '',
    consultationFee: item ? (item.consultationFeeCents / 100).toFixed(2) : '',
  });
  const [department, setDepartment] = useState(item?.department);

  // Choosing an employee suggests their department.
  const chooseEmployee = (id, option) => {
    set('employeeId', id);
    if (option && !form.departmentId) {
      set('departmentId', option.department.id);
      setDepartment(option.department);
    }
  };

  const save = async () => {
    const { employeeId, ...details } = form;
    await api(item ? `/doctors/${item.id}` : '/doctors', {
      method: item ? 'PATCH' : 'POST',
      body: item ? details : { employeeId, ...details },
    });
    onSaved(item ? 'Doctor updated.' : 'Doctor added.');
  };

  return (
    <FormModal title={item ? `Edit ${item.employee.fullName}` : 'New doctor'} onSubmit={save} onClose={onClose}>
      {(errors) => (
        <>
          {!item && (
            <Picker
              label="Employee"
              path="/employees"
              toOption={employeeOption}
              value={form.employeeId}
              onChange={chooseEmployee}
              error={errors.employeeId}
            />
          )}
          <Field label="Specialization" error={errors.specialization}>
            <input {...bind('specialization')} />
          </Field>
          <Picker
            // Remounted so that a suggested department is shown.
            key={department?.id ?? 'none'}
            label="Department"
            path="/departments"
            toOption={departmentOption}
            value={form.departmentId}
            current={department && departmentOption(department)}
            onChange={(id) => set('departmentId', id)}
            error={errors.departmentId}
          />
          <Field label={`Consultation fee (${currency})`} error={errors.consultationFee}>
            <input inputMode="decimal" {...bind('consultationFee')} />
          </Field>
        </>
      )}
    </FormModal>
  );
}

function ScheduleForm({ item, onSaved, onClose }) {
  const [rows, setRows] = useState(() => item.schedule.map((p, key) => ({ ...p, key })));
  const change = (key, name, value) => setRows(rows.map((r) => (r.key === key ? { ...r, [name]: value } : r)));
  const add = () =>
    setRows([...rows, { key: Date.now(), day: 'monday', start: '09:00', end: '12:00', slotMinutes: 15 }]);

  const save = async () => {
    const schedule = rows.map(({ day, start, end, slotMinutes }) => ({
      day,
      start,
      end,
      slotMinutes: Number(slotMinutes),
    }));
    await api(`/doctors/${item.id}/schedule`, { method: 'PUT', body: { schedule } });
    onSaved('Schedule saved.');
  };

  return (
    <FormModal title={`Weekly schedule: ${item.employee.fullName}`} onSubmit={save} onClose={onClose}>
      {() => (
        <>
          {rows.length === 0 && <Empty>No working hours yet.</Empty>}
          {rows.map((row) => (
            <fieldset key={row.key} className="period">
              <label>
                Day
                <select value={row.day} onChange={(e) => change(row.key, 'day', e.target.value)}>
                  {DAYS.map((day) => (
                    <option key={day} value={day}>
                      {capitalise(day)}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Start
                <input type="time" value={row.start} onChange={(e) => change(row.key, 'start', e.target.value)} />
              </label>
              <label>
                End
                <input type="time" value={row.end} onChange={(e) => change(row.key, 'end', e.target.value)} />
              </label>
              <label>
                Slot (min)
                <input
                  type="number"
                  min="5"
                  max="240"
                  value={row.slotMinutes}
                  onChange={(e) => change(row.key, 'slotMinutes', e.target.value)}
                />
              </label>
              <button type="button" className="secondary" onClick={() => setRows(rows.filter((r) => r !== row))}>
                Remove
              </button>
            </fieldset>
          ))}
          <p>
            <button type="button" className="secondary" onClick={add}>
              Add working period
            </button>
          </p>
        </>
      )}
    </FormModal>
  );
}

export default function Doctors() {
  const { currency } = useAuth();

  return (
    <ResourcePage
      title="Doctors"
      path="/doctors"
      newLabel="New doctor"
      searchPlaceholder="Search by name, number or specialization"
      columns={[
        { label: 'Name', render: (d) => `${d.employee.fullName} (${d.employee.employeeNumber})` },
        { label: 'Specialization', render: (d) => d.specialization },
        { label: 'Department', render: (d) => d.department.name },
        { label: 'Fee', render: (d) => formatMoney(d.consultationFeeCents, currency) },
        {
          label: 'Schedule',
          render: (d) =>
            d.schedule.length === 0
              ? '—'
              : d.schedule.map((p) => (
                  <div key={`${p.day}${p.start}`}>
                    {capitalise(p.day).slice(0, 3)} {p.start}–{p.end} ({p.slotMinutes} min)
                  </div>
                )),
        },
        { label: 'Status', render: (d) => <StatusBadge active={d.active} /> },
      ]}
      rowActions={(item, open) => (
        <>
          <button className="secondary" onClick={() => open('edit', item)}>
            Edit
          </button>
          <button className="secondary" onClick={() => open('schedule', item)}>
            Schedule
          </button>
          <button className="secondary" onClick={() => open('active', item)}>
            {item.active ? 'Deactivate' : 'Activate'}
          </button>
        </>
      )}
      renderDialog={({ type, item }, onSaved, onClose) => {
        if (type === 'edit') return <DoctorForm item={item} onSaved={onSaved} onClose={onClose} />;
        if (type === 'schedule') return <ScheduleForm item={item} onSaved={onSaved} onClose={onClose} />;
        return (
          <ActiveToggle
            path={`/doctors/${item.id}`}
            name={item.employee.fullName}
            active={item.active}
            warning="They will no longer be treated as an active doctor."
            onSaved={onSaved}
            onClose={onClose}
          />
        );
      }}
    />
  );
}
