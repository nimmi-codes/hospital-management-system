import { useEffect, useState } from 'react';
import { api } from '../api.js';
import Field from './Field.jsx';

// Free times of a doctor on a date. Raise `version` to load them again.
export default function SlotPicker({ doctorId, date, appointmentId, version, value, onChange, error }) {
  const [state, setState] = useState({});

  useEffect(() => {
    if (!doctorId || !date) return setState({});
    let stale = false;
    setState({ loading: true });
    api(`/appointments/slots?${new URLSearchParams({ doctorId, date, ...(appointmentId && { appointmentId }) })}`)
      .then((data) => !stale && setState(data))
      .catch((failure) => !stale && setState({ error: failure.message }));
    return () => {
      stale = true;
    };
  }, [doctorId, date, appointmentId, version]);

  const slots = state.slots ?? [];
  let placeholder = 'Choose a time';
  if (state.loading) placeholder = 'Loading…';
  else if (!state.slots) placeholder = 'Choose a doctor and date first';
  else if (slots.length === 0) placeholder = 'No free times';

  return (
    <Field label="Time" error={state.error ?? error} hint={state.reason}>
      <select value={value} onChange={(e) => onChange(e.target.value)} disabled={slots.length === 0}>
        <option value="">{placeholder}</option>
        {slots.map((slot) => (
          <option key={slot.start} value={slot.start}>
            {slot.start}–{slot.end}
          </option>
        ))}
      </select>
    </Field>
  );
}
