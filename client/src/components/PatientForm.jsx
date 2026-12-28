import { api } from '../api.js';
import { useAuth } from '../auth/AuthContext.jsx';
import { todayIn } from '../format.js';
import Field from './Field.jsx';
import FormModal from './FormModal.jsx';
import { useForm } from './useForm.js';

// Add Patient and Edit Patient.
export default function PatientForm({ patient, onSaved, onClose }) {
  const { timezone } = useAuth();
  const { form, bind } = useForm({
    fullName: patient?.fullName ?? '',
    dateOfBirth: patient?.dateOfBirth ?? '',
    gender: patient?.gender ?? '',
    phone: patient?.phone ?? '',
    address: patient?.address ?? '',
  });

  const save = async () => {
    const result = await api(patient ? `/patients/${patient.id}` : '/patients', {
      method: patient ? 'PATCH' : 'POST',
      body: form,
    });
    onSaved(result.patient);
  };

  return (
    <FormModal
      title={patient ? `Edit patient ${patient.patientNumber}` : 'Add patient'}
      onSubmit={save}
      onClose={onClose}
    >
      {(errors) => (
        <>
          <Field label="Full name" error={errors.fullName}>
            <input {...bind('fullName')} />
          </Field>
          <Field label="Date of birth" error={errors.dateOfBirth}>
            <input type="date" max={todayIn(timezone)} {...bind('dateOfBirth')} />
          </Field>
          <Field label="Gender" error={errors.gender}>
            <select {...bind('gender')}>
              <option value="">Choose…</option>
              <option value="male">Male</option>
              <option value="female">Female</option>
              <option value="other">Other</option>
            </select>
          </Field>
          <Field label="Phone" error={errors.phone}>
            <input type="tel" {...bind('phone')} />
          </Field>
          <Field label="Address (optional)" error={errors.address}>
            <input {...bind('address')} />
          </Field>
        </>
      )}
    </FormModal>
  );
}
