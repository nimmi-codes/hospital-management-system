import { useState } from 'react';
import { api } from '../api.js';
import FormModal from './FormModal.jsx';
import Picker, { labTestOption } from './Picker.jsx';
import { Empty } from './States.jsx';

// Requests one or more tests for a patient.
export default function LabRequestForm({ patientId, onSaved, onClose }) {
  const [tests, setTests] = useState([]);

  const add = (id, option) => {
    if (option && !tests.some((test) => test.id === id)) setTests([...tests, option]);
  };
  const save = async () => {
    await api('/lab/requests', { method: 'POST', body: { patientId, testIds: tests.map((test) => test.id) } });
    onSaved();
  };

  return (
    <FormModal title="Request lab tests" submitLabel="Request" onSubmit={save} onClose={onClose}>
      {(errors) => (
        <>
          <Picker
            // Starts again after each choice, ready for the next test.
            key={tests.length}
            label="Add a test"
            path="/lab/tests"
            toOption={labTestOption}
            value=""
            onChange={add}
            error={errors.testIds}
          />
          {tests.length === 0 && <Empty>No tests chosen.</Empty>}
          <ul className="chosen">
            {tests.map((test) => (
              <li key={test.id}>
                {test.label}
                <button
                  type="button"
                  className="secondary"
                  aria-label={`Remove ${test.label}`}
                  onClick={() => setTests(tests.filter((other) => other !== test))}
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </FormModal>
  );
}
