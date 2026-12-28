import { useState } from 'react';
import { useAuth } from '../auth/AuthContext.jsx';
import Pagination from '../components/Pagination.jsx';
import { Empty, ErrorState, Loading } from '../components/States.jsx';
import { useList } from '../components/useList.js';

const ACTIONS = ['create', 'update', 'delete', 'login', 'logout'];

export default function AuditLog() {
  const { timezone } = useAuth();
  const [action, setAction] = useState('');
  const list = useList('/audit-logs', { action });
  const time = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'medium', timeZone: timezone });

  return (
    <>
      <h1>Audit Log</h1>
      <div className="filters">
        <input
          className="search"
          type="search"
          placeholder="Search by user, record type or record ID"
          aria-label="Search audit log"
          value={list.search}
          onChange={(e) => list.setSearch(e.target.value)}
        />
        <select
          aria-label="Filter by action"
          value={action}
          onChange={(e) => {
            list.setPage(1);
            setAction(e.target.value);
          }}
        >
          <option value="">All actions</option>
          {ACTIONS.map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </select>
      </div>

      {list.error ? (
        <ErrorState message={list.error} onRetry={list.reload} />
      ) : list.loading ? (
        <Loading />
      ) : list.data.items.length === 0 ? (
        <Empty>No audit entries found.</Empty>
      ) : (
        <>
          <table>
            <thead>
              <tr>
                <th>Time ({timezone})</th>
                <th>User</th>
                <th>Action</th>
                <th>Record type</th>
                <th>Record ID</th>
              </tr>
            </thead>
            <tbody>
              {list.data.items.map((entry) => (
                <tr key={entry._id}>
                  <td data-label="Time">{time.format(new Date(entry.createdAt))}</td>
                  <td data-label="User">{entry.username}</td>
                  <td data-label="Action">{entry.action}</td>
                  <td data-label="Record type">{entry.recordType}</td>
                  <td data-label="Record ID" className="mono">{entry.recordId}</td>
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
