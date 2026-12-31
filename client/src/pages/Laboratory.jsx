import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../auth/AuthContext.jsx';
import Field from '../components/Field.jsx';
import FormModal from '../components/FormModal.jsx';
import LabResult from '../components/LabResult.jsx';
import ResourcePage from '../components/ResourcePage.jsx';
import { useForm } from '../components/useForm.js';
import { formatDateTime, formatRange, formatStatus } from '../format.js';

const STATUSES = ['requested', 'sample_collected', 'completed', 'cancelled'];

// Asks before a step that needs no further details.
function ConfirmForm({ item, action, title, submitLabel, text, done, onSaved, onClose }) {
  const save = async () => {
    await api(`/lab/requests/${item.id}/${action}`, { method: 'POST' });
    onSaved(done);
  };
  return (
    <FormModal title={title} submitLabel={submitLabel} onSubmit={save} onClose={onClose}>
      {() => <p>{text}</p>}
    </FormModal>
  );
}

// Enters the first result, or corrects a completed one.
function ResultForm({ item, onSaved, onClose }) {
  const correcting = item.status === 'completed';
  const { form, bind } = useForm({
    value: correcting ? String(item.result.value) : '',
    remarks: item.result?.remarks ?? '',
    reason: '',
  });

  const save = async () => {
    const { reason, ...result } = form;
    if (correcting) {
      const body = { ...result, reason, version: item.version };
      await api(`/lab/requests/${item.id}/correction`, { method: 'POST', body });
    } else {
      await api(`/lab/requests/${item.id}/result`, { method: 'POST', body: result });
    }
    onSaved(correcting ? 'Result corrected. The old result was kept.' : 'Result saved.');
  };

  return (
    <FormModal title={correcting ? 'Correct result' : 'Enter result'} onSubmit={save} onClose={onClose}>
      {(errors) => (
        <>
          <p>
            {item.name} for {item.patient.fullName} ({item.patient.patientNumber}). Normal: {formatRange(item)}.
          </p>
          <Field label={`Value (${item.unit})`} error={errors.value}>
            <input inputMode="decimal" {...bind('value')} />
          </Field>
          <Field label="Remarks (optional)" error={errors.remarks}>
            <textarea rows={3} {...bind('remarks')} />
          </Field>
          {correcting && (
            <Field label="Reason for the correction" error={errors.reason}>
              <input {...bind('reason')} />
            </Field>
          )}
        </>
      )}
    </FormModal>
  );
}

export default function Laboratory() {
  const { user, timezone } = useAuth();
  const [status, setStatus] = useState('');
  const can = (permission) => user.permissions.includes(permission);

  return (
    <ResourcePage
      title="Laboratory"
      path="/lab/requests"
      searchPlaceholder="Search by patient or test"
      filters={{ status }}
      filterControls={(resetPage) => (
        <select
          aria-label="Filter by status"
          value={status}
          onChange={(e) => {
            resetPage();
            setStatus(e.target.value);
          }}
        >
          <option value="">All statuses</option>
          {STATUSES.map((name) => (
            <option key={name} value={name}>
              {formatStatus(name)}
            </option>
          ))}
        </select>
      )}
      columns={[
        { label: 'Requested', render: (r) => formatDateTime(r.requestedAt, timezone) },
        { label: 'Patient', render: (r) => `${r.patient.fullName} (${r.patient.patientNumber})` },
        { label: 'Test', render: (r) => r.name },
        {
          label: 'Sample',
          render: (r) => (
            <>
              {r.sampleType}
              {r.collectedAt && (
                <div>
                  <small>
                    {formatDateTime(r.collectedAt, timezone)} by {r.collectedBy}
                  </small>
                </div>
              )}
            </>
          ),
        },
        { label: 'Status', render: (r) => formatStatus(r.status) },
        ...(can('lab:results')
          ? [{ label: 'Result', render: (r) => (r.result ? <LabResult request={r} /> : '—') }]
          : []),
      ]}
      rowActions={(item, open) => (
        <>
          {item.status === 'requested' && can('lab:collect') && (
            <button className="secondary" onClick={() => open('collect', item)}>
              Collect sample
            </button>
          )}
          {item.status === 'sample_collected' && can('lab:enter') && (
            <button className="secondary" onClick={() => open('result', item)}>
              Enter result
            </button>
          )}
          {item.status === 'completed' && can('lab:enter') && (
            <button className="secondary" onClick={() => open('result', item)}>
              Correct result
            </button>
          )}
          {item.status === 'completed' && can('lab:results') && (
            <Link className="button-link" to={`/lab-reports/${item.orderId}`}>
              Lab report
            </Link>
          )}
          {item.canCancel && (
            <button className="secondary" onClick={() => open('cancel', item)}>
              Cancel test
            </button>
          )}
        </>
      )}
      renderDialog={({ type, item }, onSaved, onClose) => {
        const shared = { item, onSaved, onClose };
        const who = `${item.patient.fullName} (${item.patient.patientNumber})`;
        if (type === 'result') return <ResultForm {...shared} />;
        if (type === 'collect') {
          return (
            <ConfirmForm
              {...shared}
              action="collect"
              title="Collect sample"
              submitLabel="Sample collected"
              text={`${item.sampleType} for ${item.name}, from ${who}. Your name and the time are recorded.`}
              done="Sample collection recorded."
            />
          );
        }
        return (
          <ConfirmForm
            {...shared}
            action="cancel"
            title="Cancel test?"
            submitLabel="Yes, cancel test"
            text={`${item.name} for ${who}. This cannot be undone.`}
            done="Test cancelled."
          />
        );
      }}
    />
  );
}
