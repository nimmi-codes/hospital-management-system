import { useAuth } from '../auth/AuthContext.jsx';
import { formatDate, formatStatus } from '../format.js';
import Pagination from './Pagination.jsx';
import { Empty, ErrorState, Loading } from './States.jsx';
import { useList } from './useList.js';

function AppointmentHistory({ patientId }) {
  const list = useList('/appointments', { patientId });
  const { permissions } = useAuth().user;

  if (list.error) return <ErrorState message={list.error} onRetry={list.reload} />;
  if (list.loading) return <Loading />;
  return (
    <>
      {!permissions.includes('appointments:view') && <p>Only your own appointments are shown.</p>}
      {list.data.items.length === 0 ? (
        <Empty>No appointments yet.</Empty>
      ) : (
        <>
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>Time</th>
                <th>Doctor</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {list.data.items.map((item) => (
                <tr key={item.id}>
                  <td data-label="Date">{formatDate(item.date)}</td>
                  <td data-label="Time">
                    {item.start}–{item.end}
                  </td>
                  <td data-label="Doctor">{item.doctor.fullName}</td>
                  <td data-label="Status">
                    {formatStatus(item.status)}
                    {item.cancelReason && `: ${item.cancelReason}`}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <Pagination {...list.data} onChange={list.setPage} />
        </>
      )}
    </>
  );
}

// View History. Later phases add medical records, lab, pharmacy and admissions here.
export default function PatientHistory({ patientId }) {
  return (
    <section className="section">
      <h2>View History</h2>
      <h3>Appointments</h3>
      <AppointmentHistory patientId={patientId} />
    </section>
  );
}
