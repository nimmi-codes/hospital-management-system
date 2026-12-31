import { useAuth } from '../auth/AuthContext.jsx';
import ResourcePage from '../components/ResourcePage.jsx';
import { capitalise, formatDateTime } from '../format.js';

export default function StockHistory() {
  const { timezone } = useAuth();

  return (
    <ResourcePage
      title="Stock History"
      path="/stock/movements"
      searchPlaceholder="Search by medicine"
      columns={[
        { label: 'Time', render: (m) => formatDateTime(m.createdAt, timezone) },
        { label: 'Medicine', render: (m) => m.medicine },
        { label: 'Batch', render: (m) => m.batchNumber },
        { label: 'Type', render: (m) => capitalise(m.type) },
        { label: 'Change', render: (m) => (m.change > 0 ? `+${m.change}` : m.change) },
        { label: 'In batch after', render: (m) => m.balance },
        { label: 'Reason', render: (m) => m.reason || '—' },
        { label: 'By', render: (m) => m.user },
      ]}
    />
  );
}
