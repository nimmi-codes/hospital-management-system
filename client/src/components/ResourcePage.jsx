import { useState } from 'react';
import Pagination from './Pagination.jsx';
import { Empty, ErrorState, Loading } from './States.jsx';
import { useList } from './useList.js';

// A searchable, paginated table with an optional "new" button and per-row dialogs.
export default function ResourcePage({
  title,
  path,
  newLabel,
  searchPlaceholder,
  filters,
  filterControls,
  columns,
  rowActions,
  renderDialog,
}) {
  const list = useList(path, filters);
  const [dialog, setDialog] = useState(null);
  const [message, setMessage] = useState('');

  const open = (type, item) => {
    setMessage('');
    setDialog({ type, item });
  };
  const close = () => setDialog(null);
  const saved = (text) => {
    close();
    setMessage(text);
    list.reload();
  };

  return (
    <>
      <div className="page-header">
        <h1>{title}</h1>
        {newLabel && <button onClick={() => open('edit')}>{newLabel}</button>}
      </div>
      {message && (
        <p className="success" role="status">
          {message}
        </p>
      )}
      <div className="filters">
        <input
          className="search"
          type="search"
          placeholder={searchPlaceholder}
          aria-label={searchPlaceholder}
          value={list.search}
          onChange={(e) => list.setSearch(e.target.value)}
        />
        {/* Changing a filter goes back to the first page. */}
        {filterControls?.(() => list.setPage(1))}
      </div>

      {list.error ? (
        <ErrorState message={list.error} onRetry={list.reload} />
      ) : list.loading ? (
        <Loading />
      ) : list.data.items.length === 0 ? (
        <Empty>Nothing found.</Empty>
      ) : (
        <>
          <table>
            <thead>
              <tr>
                {columns.map((column) => (
                  <th key={column.label}>{column.label}</th>
                ))}
                {rowActions && <th>Actions</th>}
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
                  {rowActions && (
                    <td data-label="Actions">
                      <div className="row-actions">{rowActions(item, open)}</div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
          <Pagination {...list.data} onChange={list.setPage} />
        </>
      )}

      {dialog && renderDialog(dialog, saved, close)}
    </>
  );
}
