import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../auth/AuthContext.jsx';
import { formatDate, formatStatus, todayIn } from '../format.js';
import AdmissionForm from './AdmissionForm.jsx';
import Field from './Field.jsx';
import FormModal from './FormModal.jsx';
import Modal from './Modal.jsx';
import Picker, { doctorOption, patientOption } from './Picker.jsx';
import SlotPicker from './SlotPicker.jsx';
import { useForm } from './useForm.js';

// Date and free time. When saving fails the times are loaded again, because
// someone else may have just taken the chosen one.
function useSlotForm(initial) {
  const { form, set, bind } = useForm(initial);
  const [version, setVersion] = useState(0);
  const { timezone } = useAuth();

  const change = (name, value) => {
    set(name, value);
    set('start', '');
  };
  const send = async (path, options) => {
    try {
      return await api(path, options);
    } catch (failure) {
      if (failure.status === 409) {
        set('start', '');
        setVersion((v) => v + 1);
      }
      throw failure;
    }
  };
  const fields = (errors, doctorId, appointmentId) => (
    <>
      <Field label="Date" error={errors.date}>
        <input
          type="date"
          min={todayIn(timezone)}
          value={form.date}
          onChange={(e) => change('date', e.target.value)}
        />
      </Field>
      <SlotPicker
        doctorId={doctorId}
        date={form.date}
        appointmentId={appointmentId}
        version={version}
        value={form.start}
        onChange={(start) => set('start', start)}
        error={errors.start}
      />
    </>
  );
  return { form, set, bind, change, send, fields };
}

export function BookingForm({ date, onSaved, onClose }) {
  const { form, set, change, send, fields } = useSlotForm({ patientId: '', doctorId: '', date, start: '' });
  const save = async () => {
    const { appointment } = await send('/appointments', { method: 'POST', body: form });
    onSaved('Appointment booked.', appointment.date);
  };

  return (
    <FormModal title="Book appointment" submitLabel="Book" onSubmit={save} onClose={onClose}>
      {(errors) => (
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
            onChange={(id) => change('doctorId', id)}
            error={errors.doctorId}
          />
          {fields(errors, form.doctorId)}
        </>
      )}
    </FormModal>
  );
}

function RescheduleForm({ appointment, onSaved, onClose }) {
  const { form, send, fields } = useSlotForm({ date: appointment.date, start: '' });
  const save = async () => {
    const result = await send(`/appointments/${appointment.id}/reschedule`, { method: 'PATCH', body: form });
    onSaved('Appointment rescheduled.', result.appointment.date);
  };

  return (
    <FormModal title={`Reschedule ${appointment.patient.fullName}`} submitLabel="Reschedule" onSubmit={save} onClose={onClose}>
      {(errors) => (
        <>
          <p>
            Now {formatDate(appointment.date)}, {appointment.start} with {appointment.doctor.fullName}.
          </p>
          {fields(errors, appointment.doctor.id, appointment.id)}
        </>
      )}
    </FormModal>
  );
}

function CancelForm({ appointment, onSaved, onClose }) {
  const { form, bind } = useForm({ reason: '' });
  const save = async () => {
    await api(`/appointments/${appointment.id}/status`, {
      method: 'PATCH',
      body: { status: 'cancelled', reason: form.reason },
    });
    onSaved('Appointment cancelled.');
  };

  return (
    <FormModal title={`Cancel ${appointment.patient.fullName}?`} submitLabel="Cancel appointment" onSubmit={save} onClose={onClose}>
      {(errors) => (
        <Field label="Reason" error={errors.reason}>
          <input {...bind('reason')} />
        </Field>
      )}
    </FormModal>
  );
}

const STATUS_ACTIONS = { checked_in: 'Check in', completed: 'Complete', no_show: 'No show' };

// Details of one appointment with the changes this user may make.
export function AppointmentDialog({ appointment, onSaved, onClose }) {
  const { permissions } = useAuth().user;
  const [mode, setMode] = useState('view');
  const [state, setState] = useState({});
  const canManage = permissions.includes('appointments:manage');
  const canChangeStatus = canManage || permissions.includes('appointments:own');
  const canAdmit =
    permissions.includes('admissions:admit') && ['checked_in', 'completed'].includes(appointment.status);
  const next = canChangeStatus ? appointment.nextStatuses : [];

  const setStatus = async (status) => {
    setState({ busy: true });
    try {
      await api(`/appointments/${appointment.id}/status`, { method: 'PATCH', body: { status } });
      onSaved(`Appointment marked as ${formatStatus(status).toLowerCase()}.`);
    } catch (failure) {
      setState({ error: failure.message });
    }
  };

  if (mode === 'reschedule') return <RescheduleForm appointment={appointment} onSaved={onSaved} onClose={onClose} />;
  if (mode === 'admit') return <AdmissionForm appointment={appointment} onSaved={onSaved} onClose={onClose} />;
  if (mode === 'cancel') return <CancelForm appointment={appointment} onSaved={onSaved} onClose={onClose} />;

  return (
    <Modal title="Appointment" onClose={onClose}>
      {state.error && (
        <p className="alert" role="alert">
          {state.error}
        </p>
      )}
      <dl className="details">
        <dt>Patient</dt>
        <dd>
          <Link to={`/patients/${appointment.patient.id}`}>
            {appointment.patient.fullName} ({appointment.patient.patientNumber})
          </Link>
        </dd>
        <dt>Doctor</dt>
        <dd>
          {appointment.doctor.fullName} ({appointment.doctor.specialization})
        </dd>
        <dt>Time</dt>
        <dd>
          {formatDate(appointment.date)}, {appointment.start}–{appointment.end}
        </dd>
        <dt>Status</dt>
        <dd>{formatStatus(appointment.status)}</dd>
        {appointment.cancelReason && (
          <>
            <dt>Reason</dt>
            <dd>{appointment.cancelReason}</dd>
          </>
        )}
      </dl>
      <div className="toolbar">
        {next
          .filter((status) => STATUS_ACTIONS[status])
          .map((status) => (
            <button key={status} disabled={state.busy} onClick={() => setStatus(status)}>
              {STATUS_ACTIONS[status]}
            </button>
          ))}
        {canManage && appointment.status === 'scheduled' && (
          <button className="secondary" onClick={() => setMode('reschedule')}>
            Reschedule
          </button>
        )}
        {canAdmit && (
          <button className="secondary" onClick={() => setMode('admit')}>
            Admit patient
          </button>
        )}
        {next.includes('cancelled') && (
          <button className="secondary" onClick={() => setMode('cancel')}>
            Cancel appointment
          </button>
        )}
        <button className="secondary" onClick={onClose}>
          Close
        </button>
      </div>
    </Modal>
  );
}
