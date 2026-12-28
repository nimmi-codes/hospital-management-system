import { useRef, useState } from 'react';
import { api } from '../api.js';
import { useAuth } from '../auth/AuthContext.jsx';
import { formatDateTime, formatSize } from '../format.js';
import Pagination from './Pagination.jsx';
import { Empty, ErrorState, Loading } from './States.jsx';
import { useList } from './useList.js';

const MAX_BYTES = 5 * 1024 * 1024;

function UploadForm({ patientId, onUploaded }) {
  const input = useRef(null);
  const [state, setState] = useState({});

  const upload = async (event) => {
    event.preventDefault();
    const file = input.current.files[0];
    if (!file) return setState({ error: 'Choose a file to upload' });
    if (file.size > MAX_BYTES) return setState({ error: 'The file is larger than 5 MB' });

    setState({ busy: true });
    try {
      await api(`/patients/${patientId}/documents`, { method: 'POST', file });
      input.current.value = '';
      setState({ message: 'Document uploaded.' });
      onUploaded();
    } catch (failure) {
      setState({ error: failure.message });
    }
  };

  return (
    <form onSubmit={upload}>
      <div className="upload">
        <input ref={input} type="file" accept=".pdf,.jpg,.jpeg,.png" aria-label="Document to upload" />
        <button disabled={state.busy}>{state.busy ? 'Uploading…' : 'Upload'}</button>
      </div>
      <p>
        <small>PDF, JPG or PNG, up to 5 MB.</small>
      </p>
      {state.error && (
        <p className="alert" role="alert">
          {state.error}
        </p>
      )}
      {state.message && (
        <p className="success" role="status">
          {state.message}
        </p>
      )}
    </form>
  );
}

export default function PatientDocuments({ patientId }) {
  const { user, timezone } = useAuth();
  const list = useList(`/patients/${patientId}/documents`);
  const [error, setError] = useState('');
  const canOpen = user.permissions.includes('documents:view');

  const download = async (document_) => {
    setError('');
    try {
      const blob = await api(`/patients/${patientId}/documents/${document_.id}`, { blob: true });
      const url = URL.createObjectURL(blob);
      const link = Object.assign(document.createElement('a'), { href: url, download: document_.fileName });
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (failure) {
      setError(failure.message);
    }
  };

  return (
    <section className="section">
      <h2>Documents</h2>
      {user.permissions.includes('documents:upload') && (
        <UploadForm patientId={patientId} onUploaded={list.reload} />
      )}
      {error && (
        <p className="alert" role="alert">
          {error}
        </p>
      )}

      {list.error ? (
        <ErrorState message={list.error} onRetry={list.reload} />
      ) : list.loading ? (
        <Loading />
      ) : list.data.items.length === 0 ? (
        <Empty>No documents yet.</Empty>
      ) : (
        <>
          <table>
            <thead>
              <tr>
                <th>File</th>
                <th>Size</th>
                <th>Uploaded</th>
                <th>By</th>
                {canOpen && <th>Actions</th>}
              </tr>
            </thead>
            <tbody>
              {list.data.items.map((item) => (
                <tr key={item.id}>
                  <td data-label="File">{item.fileName}</td>
                  <td data-label="Size">{formatSize(item.size)}</td>
                  <td data-label="Uploaded">{formatDateTime(item.createdAt, timezone)}</td>
                  <td data-label="By">{item.uploadedBy}</td>
                  {canOpen && (
                    <td data-label="Actions">
                      <div className="row-actions">
                        <button className="secondary" onClick={() => download(item)}>
                          Download
                        </button>
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
          <Pagination {...list.data} onChange={list.setPage} />
        </>
      )}
    </section>
  );
}
