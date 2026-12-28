import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../auth/AuthContext.jsx';
import PatientDocuments from '../components/PatientDocuments.jsx';
import PatientForm from '../components/PatientForm.jsx';
import PatientHistory from '../components/PatientHistory.jsx';
import { ErrorState, Loading } from '../components/States.jsx';
import { capitalise } from '../format.js';

export default function PatientProfile() {
  const { id } = useParams();
  const canManage = useAuth().user.permissions.includes('patients:manage');
  const [state, setState] = useState({ loading: true });
  const [editing, setEditing] = useState(false);
  const [message, setMessage] = useState('');

  const load = useCallback(() => {
    let stale = false;
    setState({ loading: true });
    api(`/patients/${id}`)
      .then(({ patient }) => !stale && setState({ patient }))
      .catch((error) => !stale && setState({ error: error.message }));
    return () => {
      stale = true;
    };
  }, [id]);
  useEffect(load, [load]);

  if (state.loading) return <Loading />;
  if (state.error) return <ErrorState message={state.error} onRetry={load} />;
  const { patient } = state;

  return (
    <>
      <p>
        <Link to="/patients">← All patients</Link>
      </p>
      <div className="page-header">
        <h1>{patient.fullName}</h1>
        {canManage && (
          <button
            onClick={() => {
              setMessage('');
              setEditing(true);
            }}
          >
            Edit patient
          </button>
        )}
      </div>
      {message && (
        <p className="success" role="status">
          {message}
        </p>
      )}
      <dl className="card details">
        <dt>Patient number</dt>
        <dd>{patient.patientNumber}</dd>
        <dt>Date of birth</dt>
        <dd>{patient.dateOfBirth}</dd>
        <dt>Gender</dt>
        <dd>{capitalise(patient.gender)}</dd>
        <dt>Phone</dt>
        <dd>{patient.phone}</dd>
        <dt>Address</dt>
        <dd>{patient.address || '—'}</dd>
      </dl>

      <PatientHistory patientId={id} />
      <PatientDocuments patientId={id} />

      {editing && (
        <PatientForm
          patient={patient}
          onSaved={(updated) => {
            setEditing(false);
            setState({ patient: updated });
            setMessage('Patient updated.');
          }}
          onClose={() => setEditing(false)}
        />
      )}
    </>
  );
}
