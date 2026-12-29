import { useCallback, useEffect, useState } from 'react';
import { api } from '../api.js';
import { formatDate } from '../format.js';
import Field from './Field.jsx';
import FormModal from './FormModal.jsx';
import Picker, { medicineOption } from './Picker.jsx';
import { Empty } from './States.jsx';
import { useForm } from './useForm.js';

// The visits a record can be written for, as options of one select.
function useVisits(patientId, enabled) {
  const [state, setState] = useState({ loading: enabled });
  const load = useCallback(() => {
    if (!enabled) return;
    setState({ loading: true });
    api(`/medical-records/visits?patientId=${patientId}`)
      .then(({ appointments, admissions }) =>
        setState({
          options: [
            ...appointments.map((a) => ({
              value: `appointmentId:${a.id}`,
              label: `Appointment on ${formatDate(a.date)}`,
            })),
            ...admissions.map((a) => ({
              value: `admissionId:${a.id}`,
              label: `Admission from ${formatDate(a.admittedOn)}, ${a.ward}, bed ${a.bed}`,
            })),
          ],
        }),
      )
      .catch((error) => setState({ error: error.message }));
  }, [patientId, enabled]);
  useEffect(load, [load]);
  return state;
}

const EMPTY_ITEM = { medicineId: '', dose: '', frequency: '', duration: '', quantity: '' };

function MedicineRow({ item, index, errors, onChange, onRemove }) {
  const error = (name) => errors[`prescription.${index}.${name}`];
  const input = (name, label, props) => (
    <Field label={label} error={error(name)}>
      <input value={item[name]} onChange={(e) => onChange({ [name]: e.target.value })} {...props} />
    </Field>
  );

  return (
    <fieldset className="medicine-row">
      <Picker
        label={`Medicine ${index + 1}`}
        path="/medicines"
        toOption={medicineOption}
        value={item.medicineId}
        current={item.name && medicineOption({ ...item, id: item.medicineId })}
        onChange={(medicineId) => onChange({ medicineId })}
        error={error('medicineId')}
      />
      {input('dose', 'Dose', { placeholder: '1 tablet' })}
      {input('frequency', 'Frequency', { placeholder: 'Three times a day' })}
      {input('duration', 'Duration', { placeholder: '5 days' })}
      {input('quantity', 'Quantity', { type: 'number', min: 1 })}
      <button type="button" className="secondary" onClick={onRemove}>
        Remove medicine
      </button>
    </fieldset>
  );
}

// Creates a record for a patient, or edits `record`.
export default function RecordForm({ patientId, record, onSaved, onClose }) {
  const visits = useVisits(patientId, !record);
  const { form, set, bind } = useForm({
    visit: '',
    diagnosis: record?.diagnosis ?? '',
    treatment: record?.treatment ?? '',
    notes: record?.notes ?? '',
  });
  const [items, setItems] = useState(() =>
    (record?.prescription?.items ?? []).map((item, key) => ({ ...item, key })),
  );
  const change = (key, values) =>
    setItems((all) => all.map((item) => (item.key === key ? { ...item, ...values } : item)));

  const save = async () => {
    const { visit, ...content } = form;
    const body = {
      ...content,
      prescription: items.map(({ medicineId, dose, frequency, duration, quantity }) => ({
        medicineId,
        dose,
        frequency,
        duration,
        quantity: Number(quantity),
      })),
    };
    if (record) {
      body.version = record.version;
    } else if (visit) {
      const [field, id] = visit.split(':');
      body[field] = id;
    }
    const result = await api(record ? `/medical-records/${record.id}` : '/medical-records', {
      method: record ? 'PUT' : 'POST',
      body,
    });
    onSaved(result.record);
  };

  const noVisits = visits.options?.length === 0;

  return (
    <FormModal title={record ? 'Edit medical record' : 'New medical record'} wide onSubmit={save} onClose={onClose}>
      {(errors) => (
        <>
          {!record && (
            <Field
              label="Visit"
              error={visits.error ?? errors.visit}
              hint={noVisits && 'There is no visit to write about. The patient must be checked in or admitted first.'}
            >
              <select {...bind('visit')} disabled={!visits.options?.length}>
                <option value="">{visits.loading ? 'Loading…' : 'Choose a visit'}</option>
                {visits.options?.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </Field>
          )}
          <Field label="Diagnosis" error={errors.diagnosis}>
            <textarea rows={2} {...bind('diagnosis')} />
          </Field>
          <Field label="Treatment" error={errors.treatment}>
            <textarea rows={3} {...bind('treatment')} />
          </Field>
          <Field label="Notes" error={errors.notes}>
            <textarea rows={3} {...bind('notes')} />
          </Field>
          <h3>Prescription</h3>
          {items.length === 0 && <Empty>No medicines.</Empty>}
          {items.map((item, index) => (
            <MedicineRow
              key={item.key}
              item={item}
              index={index}
              errors={errors}
              onChange={(values) => change(item.key, values)}
              onRemove={() => setItems(items.filter((other) => other !== item))}
            />
          ))}
          <p>
            <button
              type="button"
              className="secondary"
              onClick={() => setItems([...items, { ...EMPTY_ITEM, key: Date.now() }])}
            >
              Add medicine
            </button>
          </p>
        </>
      )}
    </FormModal>
  );
}
