import ListTable from '../components/ListTable.jsx';
import { useList } from '../components/useList.js';
import { formatDate } from '../format.js';

const nameOf = (m) => `${m.name} ${m.strength} (${m.form})`;

const BATCH_COLUMNS = [
  { label: 'Medicine', render: (b) => nameOf(b.medicine) },
  { label: 'Batch', render: (b) => b.batchNumber },
  { label: 'Quantity', render: (b) => b.quantity },
  { label: 'Expires', render: (b) => formatDate(b.expiryDate) },
];

function Section({ title, path, filters, columns, empty }) {
  const list = useList(path, filters);
  return (
    <section className="section">
      <h2>{title}</h2>
      <ListTable list={list} columns={columns} empty={empty} />
    </section>
  );
}

export default function StockAlerts() {
  return (
    <>
      <h1>Stock Alerts</h1>
      <Section
        title="Expired"
        path="/stock/batches"
        filters={{ expiry: 'expired' }}
        columns={BATCH_COLUMNS}
        empty="No expired batches in stock."
      />
      <Section
        title="Expiring within 30 days"
        path="/stock/batches"
        filters={{ expiry: 'expiring' }}
        columns={BATCH_COLUMNS}
        empty="No batches expire within 30 days."
      />
      <Section
        title="Low stock"
        path="/stock/low"
        columns={[
          { label: 'Medicine', render: nameOf },
          { label: 'Usable stock', render: (m) => m.stock },
          { label: 'Low-stock level', render: (m) => m.lowStockLevel },
        ]}
        empty="No medicines are low on stock."
      />
    </>
  );
}
