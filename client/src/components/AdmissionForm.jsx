import { api } from '../api.js';
import { useAuth } from '../auth/AuthContext.jsx';
import { todayIn } from '../format.js';
import Field from './Field.jsx';
import FormModal from './FormModal.jsx';
import Picker, { doctorOption, patientOption } from './Picker.jsx';
import { useForm } from './useForm.js';

// Admits a patient. With an appointment, the patient and doctor come from it.
export default function AdmissionForm({ appointment, onSaved, onClose }) {
  const { timezone, currency } = useAuth();
  const { form, set, bind } = useForm({
    patientId: appointment?.patient.id ?? '',
    doctorId: appointment?.doctor.id ?? '',
    ward: '',
    bed: '',
    admittedOn: todayIn(timezone),
    dailyCharge: '',
  });

  const save = async () => {
    const body = { ...form, ...(appointment && { appointmentId: appointment.id }) };
    await api('/admissions', { method: 'POST', body });
    onSaved('Patient admitted.');
  };

  return (
    <FormModal title="Admit patient" submitLabel="Admit" onSubmit={save} onClose={onClose}>
      {(errors) => (
        <>
          {appointment ? (
            <p>
              {appointment.patient.fullName} ({appointment.patient.patientNumber}), under{' '}
              {appointment.doctor.fullName}
            </p>
          ) : (
            <>
              <Picker
                label="Patient"
                path="/patients"
                toOption={patientOption}
                value={form.patientId}
                onChange={(id) => set('patientId', id)}
                error={errors.patientId}
              />
              <Picker
                label="Doctor"
                path="/appointments/doctors"
                toOption={doctorOption}
                value={form.doctorId}
                onChange={(id) => set('doctorId', id)}
                error={errors.doctorId}
              />
            </>
          )}
          <Field label="Ward" error={errors.ward}>
            <input {...bind('ward')} />
          </Field>
          <Field label="Bed" error={errors.bed}>
            <input {...bind('bed')} />
          </Field>
          <Field label="Admission date" error={errors.admittedOn}>
            <input type="date" max={todayIn(timezone)} {...bind('admittedOn')} />
          </Field>
          <Field label={`Daily charge (${currency})`} error={errors.dailyCharge}>
            <input inputMode="decimal" {...bind('dailyCharge')} />
          </Field>
        </>
      )}
    </FormModal>
  );
}
