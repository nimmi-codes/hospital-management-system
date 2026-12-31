import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../auth/AuthContext.jsx';
import RecordForm from '../components/RecordForm.jsx';
import { Empty, ErrorState, Loading } from '../components/States.jsx';
import { capitalise, formatDate, formatDateTime } from '../format.js';

function Medicines({ items }) {
  if (!items?.length) return <p>None</p>;
  return (
    <table>
      <thead>
        <tr>
          <th>Medicine</th>
          <th>Dose</th>
          <th>Frequency</th>
          <th>Duration</th>
          <th>Quantity</th>
        </tr>
      </thead>
      <tbody>
        {items.map((item, index) => (
          <tr key={index}>
            <td data-label="Medicine">
              {item.name} {item.strength} ({item.form})
            </td>
            <td data-label="Dose">{item.dose}</td>
            <td data-label="Frequency">{item.frequency}</td>
            <td data-label="Duration">{item.duration}</td>
            <td data-label="Quantity">{item.quantity}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Content({ diagnosis, treatment, notes, items }) {
  return (
    <>
      <h2>Diagnosis</h2>
      <p className="long-text">{diagnosis}</p>
      <h2>Treatment</h2>
      <p className="long-text">{treatment || '—'}</p>
      <h2>Notes</h2>
      <p className="long-text">{notes || '—'}</p>
      <h2>Prescription</h2>
      <Medicines items={items} />
    </>
  );
}

// The report for one record. Only the report itself is printed.
export default function MedicalReport() {
  const { id } = useParams();
  const { timezone } = useAuth();
  const [state, setState] = useState({ loading: true });
  const [editing, setEditing] = useState(false);
  const [message, setMessage] = useState('');

  const load = useCallback(() => {
    let stale = false;
    setState({ loading: true });
    api(`/medical-records/${id}`)
      .then(({ record }) => !stale && setState({ record }))
      .catch((error) => !stale && setState({ error: error.message }));
    return () => {
      stale = true;
    };
  }, [id]);
  useEffect(load, [load]);

  if (state.loading) return <Loading />;
  if (state.error) return <ErrorState message={state.error} onRetry={load} />;
  const { record } = state;
  const { patient, doctor } = record;

  return (
    <>
      <div className="page-header no-print">
        <Link to={`/patients/${patient.id}`}>← Patient history</Link>
        <div className="row-actions">
          {record.canEdit && (
            <button
              className="secondary"
              onClick={() => {
                setMessage('');
                setEditing(true);
              }}
            >
              Edit record
            </button>
          )}
          <button onClick={() => window.print()}>Print report</button>
        </div>
      </div>
      {message && (
        <p className="success no-print" role="status">
          {message}
        </p>
      )}

      <article className="card report">
        <h1>Medical Report</h1>
        <dl className="details">
          <dt>Patient</dt>
          <dd>
            {patient.fullName} ({patient.patientNumber})
          </dd>
          <dt>Date of birth</dt>
          <dd>{formatDate(patient.dateOfBirth, { day: 'numeric', month: 'long', year: 'numeric' })}</dd>
          <dt>Gender</dt>
          <dd>{capitalise(patient.gender)}</dd>
          <dt>Visit</dt>
          <dd>
            {formatDate(record.visitDate)}, {record.visitType}
          </dd>
          <dt>Doctor</dt>
          <dd>
            {doctor.fullName}, {doctor.specialization}
          </dd>
        </dl>
        <Content {...record} items={record.prescription?.items} />
        <p className="signature">Signature: ______________________________</p>
        <small>
          Version {record.version}, saved {formatDateTime(record.savedAt, timezone)} by {record.savedBy}
        </small>
      </article>

      {record.prescription && (
        <p className="no-print">
          Pharmacy: {record.prescription.status}.{' '}
          {record.prescription.items
            .map((i) => `${i.name} ${i.dispensedQuantity} of ${i.quantity}`)
            .join(', ')}
        </p>
      )}

      <section className="section no-print">
        <h2>Earlier versions</h2>
        {record.earlierVersions.length === 0 && <Empty>This record has not been edited.</Empty>}
        {record.earlierVersions.map((old) => (
          <details key={old.version} className="card">
            <summary>
              Version {old.version}, saved {formatDateTime(old.savedAt, timezone)} by {old.savedBy}
            </summary>
            <Content {...old} items={old.prescription} />
          </details>
        ))}
      </section>

      {editing && (
        <RecordForm
          record={record}
          onSaved={(updated) => {
            setEditing(false);
            setState({ record: updated });
            setMessage('Medical record updated. The earlier version was kept.');
          }}
          onClose={() => setEditing(false)}
        />
      )}
    </>
  );
}
