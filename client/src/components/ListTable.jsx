import Pagination from './Pagination.jsx';
import { Empty, ErrorState, Loading } from './States.jsx';

// One paginated, read-only table with its loading, error and empty states.
export default function ListTable({ list, columns, empty }) {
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
