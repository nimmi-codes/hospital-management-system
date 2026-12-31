import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext.jsx';
import { capitalise, formatDate, formatDateTime, formatRange, formatStatus } from '../format.js';
import LabRequestForm from './LabRequestForm.jsx';
import LabResult from './LabResult.jsx';
import Pagination from './Pagination.jsx';
import RecordForm from './RecordForm.jsx';
import { Empty, ErrorState, Loading } from './States.jsx';
import { useList } from './useList.js';

// One paginated table of the history.
function HistoryTable({ list, columns, empty }) {
  if (list.error) return <ErrorState message={list.error} onRetry={list.reload} />;
  if (list.loading) return <Loading />;
  if (list.data.items.length === 0) return <Empty>{empty}</Empty>;
  return (
    <>
      <table>
        <thead>
          <tr>
            {columns.map((column) => (
              <th key={column.label}>{column.label}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {list.data.items.map((item) => (
            <tr key={item.id}>
              {columns.map((column) => (
                <td key={column.label} data-label={column.label}>
                  {column.render(item)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <Pagination {...list.data} onChange={list.setPage} />
    </>
  );
}

function RecordHistory({ patientId, canWrite }) {
  const list = useList('/medical-records', { patientId });
  const [adding, setAdding] = useState(false);
  const [message, setMessage] = useState('');

  return (
    <>
      <div className="page-header">
        <h3>Treatment history</h3>
        {canWrite && (
          <button
            onClick={() => {
              setMessage('');
              setAdding(true);
            }}
          >
            New medical record
          </button>
        )}
      </div>
      {message && (
        <p className="success" role="status">
          {message}
        </p>
      )}
      <HistoryTable
        list={list}
        empty="No medical records yet."
        columns={[
          { label: 'Date', render: (r) => formatDate(r.visitDate) },
          { label: 'Visit', render: (r) => capitalise(r.visitType) },
          { label: 'Doctor', render: (r) => r.doctor.fullName },
          { label: 'Diagnosis', render: (r) => r.diagnosis },
          { label: 'Treatment', render: (r) => r.treatment || '—' },
          {
            label: 'Prescription',
            render: (r) =>
              r.prescription
                ? r.prescription.items.map((i, n) => (
                    <div key={n}>
                      {i.name} {i.strength}
                    </div>
                  ))
                : '—',
          },
          {
            label: 'Actions',
            render: (r) => (
              <Link className="button-link" to={`/medical-records/${r.id}`}>
                View report
              </Link>
            ),
          },
        ]}
      />
      {adding && (
        <RecordForm
          patientId={patientId}
          onSaved={() => {
            setAdding(false);
            setMessage('Medical record saved.');
            list.reload();
          }}
          onClose={() => setAdding(false)}
        />
      )}
    </>
  );
}

function LabHistory({ patientId, canRequest }) {
  const { timezone } = useAuth();
  const list = useList('/lab/results', { patientId });
  const [requesting, setRequesting] = useState(false);
  const [message, setMessage] = useState('');

  return (
    <>
      <div className="page-header">
        <h3>Laboratory results</h3>
        {canRequest && (
          <button
            onClick={() => {
              setMessage('');
              setRequesting(true);
            }}
          >
            Request lab tests
          </button>
        )}
      </div>
      {message && (
        <p className="success" role="status">
          {message}
        </p>
      )}
      <HistoryTable
        list={list}
        empty="No completed lab results yet."
        columns={[
          { label: 'Completed', render: (r) => formatDateTime(r.result.enteredAt, timezone) },
          { label: 'Test', render: (r) => r.name },
          { label: 'Result', render: (r) => <LabResult request={r} /> },
          { label: 'Normal range', render: (r) => formatRange(r) },
          { label: 'Remarks', render: (r) => r.result.remarks || '—' },
          {
            label: 'Actions',
            render: (r) => (
              <Link className="button-link" to={`/lab-reports/${r.orderId}`}>
                Lab report
              </Link>
            ),
          },
        ]}
      />
      {requesting && (
        <LabRequestForm
          patientId={patientId}
          onSaved={() => {
            setRequesting(false);
            setMessage('Lab tests requested. Results appear here when they are completed.');
          }}
          onClose={() => setRequesting(false)}
        />
      )}
    </>
  );
}

function AppointmentHistory({ patientId, ownOnly }) {
  const list = useList('/appointments', { patientId });
  return (
    <>
      <h3>Appointments</h3>
      {ownOnly && <p>Only your own appointments are shown.</p>}
      <HistoryTable
        list={list}
        empty="No appointments yet."
        columns={[
          { label: 'Date', render: (a) => formatDate(a.date) },
          { label: 'Time', render: (a) => `${a.start}–${a.end}` },
          { label: 'Visit', render: (a) => capitalise(a.visitType) },
          { label: 'Doctor', render: (a) => a.doctor.fullName },
          {
            label: 'Status',
            render: (a) => formatStatus(a.status) + (a.cancelReason && `: ${a.cancelReason}`),
          },
        ]}
      />
    </>
  );
}

function AdmissionHistory({ patientId }) {
  const list = useList('/admissions', { patientId });
  return (
    <>
      <h3>Admissions</h3>
      <HistoryTable
        list={list}
        empty="No admissions yet."
        columns={[
          { label: 'Admitted', render: (a) => formatDate(a.admittedOn) },
          { label: 'Discharged', render: (a) => (a.dischargedOn ? formatDate(a.dischargedOn) : '—') },
          { label: 'Days', render: (a) => a.days ?? '—' },
          { label: 'Ward and bed', render: (a) => `${a.ward}, ${a.bed}` },
          { label: 'Doctor', render: (a) => a.doctor.fullName },
          { label: 'Status', render: (a) => capitalise(a.status) },
        ]}
      />
    </>
  );
}

// View History. A later phase adds pharmacy here.
export default function PatientHistory({ patientId }) {
  const { permissions } = useAuth().user;
  const can = (permission) => permissions.includes(permission);

  return (
    <section className="section">
      <h2>View History</h2>
      {can('records:view') && <RecordHistory patientId={patientId} canWrite={can('records:write')} />}
      {can('lab:results') && <LabHistory patientId={patientId} canRequest={can('lab:request')} />}
      <AppointmentHistory patientId={patientId} ownOnly={!can('appointments:view')} />
      {can('admissions:view') && <AdmissionHistory patientId={patientId} />}
    </section>
  );
}
