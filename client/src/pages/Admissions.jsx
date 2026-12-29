import { useState } from 'react';
import { api } from '../api.js';
import { useAuth } from '../auth/AuthContext.jsx';
import AdmissionForm from '../components/AdmissionForm.jsx';
import Field from '../components/Field.jsx';
import FormModal from '../components/FormModal.jsx';
import ResourcePage from '../components/ResourcePage.jsx';
import { useForm } from '../components/useForm.js';
import { capitalise, formatDate, formatMoney, todayIn } from '../format.js';

function DischargeForm({ item, onSaved, onClose }) {
  const today = todayIn(useAuth().timezone);
  const { form, bind } = useForm({ dischargedOn: today });
  const save = async () => {
    const { admission } = await api(`/admissions/${item.id}/discharge`, { method: 'POST', body: form });
    onSaved(`${item.patient.fullName} discharged. Days to bill: ${admission.days}.`);
  };

  return (
    <FormModal title={`Discharge ${item.patient.fullName}`} submitLabel="Discharge" onSubmit={save} onClose={onClose}>
      {(errors) => (
        <>
          <p>
            Admitted {formatDate(item.admittedOn)}, {item.ward}, bed {item.bed}.
          </p>
          <Field label="Discharge date" error={errors.dischargedOn}>
            <input type="date" min={item.admittedOn} max={today} {...bind('dischargedOn')} />
          </Field>
        </>
      )}
    </FormModal>
  );
}

export default function Admissions() {
  const { user, currency } = useAuth();
  const [status, setStatus] = useState('active');
  const canDischarge = user.permissions.includes('admissions:discharge');

  return (
    <ResourcePage
      title="Admissions"
      path="/admissions"
      newLabel={user.permissions.includes('admissions:admit') && 'Admit patient'}
      searchPlaceholder="Search by patient, ward or bed"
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
          <option value="active">Active</option>
          <option value="discharged">Discharged</option>
          <option value="">All</option>
        </select>
      )}
      columns={[
        { label: 'Patient', render: (a) => `${a.patient.fullName} (${a.patient.patientNumber})` },
        { label: 'Doctor', render: (a) => a.doctor.fullName },
        { label: 'Ward', render: (a) => a.ward },
        { label: 'Bed', render: (a) => a.bed },
        { label: 'Admitted', render: (a) => formatDate(a.admittedOn) },
        { label: 'Discharged', render: (a) => (a.dischargedOn ? `${formatDate(a.dischargedOn)} (${a.days} days)` : '—') },
        { label: 'Daily charge', render: (a) => formatMoney(a.dailyChargeCents, currency) },
        { label: 'Status', render: (a) => capitalise(a.status) },
      ]}
      rowActions={
        canDischarge &&
        ((item, open) =>
          item.status === 'active' && (
            <button className="secondary" onClick={() => open('discharge', item)}>
              Discharge
            </button>
          ))
      }
      renderDialog={({ type, item }, onSaved, onClose) =>
        type === 'discharge' ? (
          <DischargeForm item={item} onSaved={onSaved} onClose={onClose} />
        ) : (
          <AdmissionForm onSaved={onSaved} onClose={onClose} />
        )
      }
    />
  );
}
