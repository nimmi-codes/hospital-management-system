import { useState } from 'react';
import { api } from '../api.js';
import Field from '../components/Field.jsx';
import FormModal from '../components/FormModal.jsx';
import Picker, { employeeOption } from '../components/Picker.jsx';
import ResourcePage from '../components/ResourcePage.jsx';
import { useForm } from '../components/useForm.js';
import { capitalise } from '../format.js';

const TYPES = ['annual', 'casual', 'sick', 'maternity', 'unpaid', 'other'];
const STATUSES = ['pending', 'approved', 'rejected'];

const options = (values) =>
  values.map((value) => (
    <option key={value} value={value}>
      {capitalise(value)}
    </option>
  ));

function LeaveForm({ item, onSaved, onClose }) {
  const { form, set, bind } = useForm({
    employeeId: '',
    startDate: item?.startDate ?? '',
    endDate: item?.endDate ?? '',
    type: item?.type ?? 'annual',
    reason: item?.reason ?? '',
    status: item?.status ?? 'pending',
  });

  const save = async () => {
    const { employeeId, ...details } = form;
    await api(item ? `/leave/${item.id}` : '/leave', {
      method: item ? 'PATCH' : 'POST',
      body: item ? details : { employeeId, ...details },
    });
    onSaved(item ? 'Leave updated.' : 'Leave recorded.');
  };

  return (
    <FormModal title={item ? `Leave for ${item.employee.fullName}` : 'New leave'} onSubmit={save} onClose={onClose}>
      {(errors) => (
        <>
          {!item && (
            <Picker
              label="Employee"
              path="/employees"
              toOption={employeeOption}
              value={form.employeeId}
              onChange={(id) => set('employeeId', id)}
              error={errors.employeeId}
            />
          )}
          <Field label="Start date" error={errors.startDate}>
            <input type="date" {...bind('startDate')} />
          </Field>
          <Field label="End date" error={errors.endDate}>
            <input type="date" min={form.startDate} {...bind('endDate')} />
          </Field>
          <Field label="Type" error={errors.type}>
            <select {...bind('type')}>{options(TYPES)}</select>
          </Field>
          <Field label="Reason" error={errors.reason}>
            <input {...bind('reason')} />
          </Field>
          <Field label="Status" error={errors.status}>
            <select {...bind('status')}>{options(STATUSES)}</select>
          </Field>
        </>
      )}
    </FormModal>
  );
}

export default function Leave() {
  const [status, setStatus] = useState('');

  return (
    <ResourcePage
      title="Leave"
      path="/leave"
      newLabel="New leave"
      searchPlaceholder="Search by employee name or number"
      filters={{ status }}
      filterControls={(resetPage) => (
        <select
          aria-label="Filter by status"
          value={status}
          onChange={(e) => {
            resetPage();
            setStatus(e.target.value);
          }}
        >
          <option value="">All statuses</option>
          {options(STATUSES)}
        </select>
      )}
      columns={[
        { label: 'Employee', render: (l) => `${l.employee.fullName} (${l.employee.employeeNumber})` },
        { label: 'From', render: (l) => l.startDate },
        { label: 'To', render: (l) => l.endDate },
        { label: 'Type', render: (l) => capitalise(l.type) },
        { label: 'Reason', render: (l) => l.reason },
        { label: 'Status', render: (l) => capitalise(l.status) },
      ]}
      rowActions={(item, open) => (
        <button className="secondary" onClick={() => open('edit', item)}>
          Edit
        </button>
      )}
      renderDialog={({ item }, onSaved, onClose) => <LeaveForm item={item} onSaved={onSaved} onClose={onClose} />}
    />
  );
}
