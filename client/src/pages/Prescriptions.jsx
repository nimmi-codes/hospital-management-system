import { useCallback, useEffect, useState } from 'react';
import { api } from '../api.js';
import { useAuth } from '../auth/AuthContext.jsx';
import Modal from '../components/Modal.jsx';
import ResourcePage from '../components/ResourcePage.jsx';
import { ErrorState, Loading } from '../components/States.jsx';
import { formatDateTime, formatStatus } from '../format.js';

const statusOf = (p) => (p.partlyDispensed ? 'Partly dispensed' : formatStatus(p.status));

// Splits the stock over the items in order, the way the server does, because one
// medicine can be on a prescription twice.
function planItems(items) {
  const left = {};
  return items.map((item) => {
    const key = `${item.name}|${item.strength}|${item.form}`;
    left[key] ??= item.inStock;
    const remaining = item.quantity - item.dispensedQuantity;
    const now = Math.min(remaining, left[key]);
    left[key] -= now;
    return { ...item, remaining, now };
  });
}

// Shows one prescription with current stock, and dispenses it.
function PrescriptionDialog({ id, onSaved, onClose }) {
  const { timezone } = useAuth();
  const [state, setState] = useState({ loading: true });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    let stale = false;
    setState({ loading: true });
    api(`/prescriptions/${id}`)
      .then(({ prescription }) => !stale && setState({ prescription }))
      .catch((failure) => !stale && setState({ error: failure.message }));
    return () => {
      stale = true;
    };
  }, [id]);
  useEffect(load, [load]);

  const dispense = async (allowPartial) => {
    const { revision } = state.prescription;
    setBusy(true);
    setError('');
    try {
      const { prescription } = await api(`/prescriptions/${id}/dispense`, {
        method: 'POST',
        body: { revision, allowPartial },
      });
      onSaved(
        prescription.status === 'dispensed'
          ? 'Prescription dispensed.'
          : 'Partly dispensed. The remaining quantity is still pending.',
      );
    } catch (failure) {
      setError(failure.message);
      setBusy(false);
      // The prescription or the stock is no longer what the screen shows.
      if (failure.status === 409) load();
    }
  };

  const body = () => {
    if (state.loading) return <Loading />;
    if (state.error) return <ErrorState message={state.error} onRetry={load} />;
    const { prescription } = state;
    const items = planItems(prescription.items);
    const pending = prescription.status === 'pending';
    const complete = items.every((i) => i.now === i.remaining);
    const nothing = items.every((i) => i.now === 0);

    return (
      <>
        <dl className="details">
          <dt>Patient</dt>
          <dd>
            {prescription.patient.fullName} ({prescription.patient.patientNumber})
          </dd>
          <dt>Doctor</dt>
          <dd>{prescription.doctor}</dd>
          <dt>Prescribed</dt>
          <dd>{formatDateTime(prescription.prescribedAt, timezone)}</dd>
          <dt>Status</dt>
          <dd>{statusOf(prescription)}</dd>
        </dl>
        <table className="section">
          <thead>
            <tr>
              <th>Medicine</th>
              <th>Directions</th>
              <th>Prescribed</th>
              <th>Dispensed</th>
              {pending && <th>Usable stock</th>}
              {pending && <th>Dispense now</th>}
            </tr>
          </thead>
          <tbody>
            {items.map((item, index) => (
              <tr key={index}>
                <td data-label="Medicine">
                  {item.name} {item.strength} ({item.form})
                </td>
                <td data-label="Directions">
                  {item.dose}, {item.frequency}, {item.duration}
                </td>
                <td data-label="Prescribed">{item.quantity}</td>
                <td data-label="Dispensed">{item.dispensedQuantity}</td>
                {pending && <td data-label="Usable stock">{item.inStock}</td>}
                {pending && (
                  <td data-label="Dispense now">
                    <span className={item.now < item.remaining ? 'flag' : undefined}>
                      {item.now} of {item.remaining}
                    </span>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
        {pending && nothing && <p className="notice section">None of the remaining medicines are in stock.</p>}
        {pending && !complete && !nothing && (
          <p className="notice section">Stock is short. The rest stays pending and can be dispensed later.</p>
        )}
        <div className="actions section">
          <button className="secondary" onClick={onClose}>
            Close
          </button>
          {pending && !nothing && (
            <button disabled={busy} onClick={() => dispense(!complete)}>
              {complete ? 'Dispense' : 'Dispense available quantity'}
            </button>
          )}
        </div>
      </>
    );
  };

  return (
    <Modal title="Prescription" wide onClose={onClose}>
      {error && (
        <p className="alert" role="alert">
          {error}
        </p>
      )}
      {body()}
    </Modal>
  );
}

export default function Prescriptions() {
  const { timezone } = useAuth();
  const [status, setStatus] = useState('pending');

  return (
    <ResourcePage
      title="Prescriptions"
      path="/prescriptions"
      searchPlaceholder="Search by patient number, name or phone"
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
          <option value="pending">Pending</option>
          <option value="dispensed">Dispensed</option>
          <option value="cancelled">Cancelled</option>
          <option value="">All statuses</option>
        </select>
      )}
      columns={[
        { label: 'Prescribed', render: (p) => formatDateTime(p.prescribedAt, timezone) },
        { label: 'Patient', render: (p) => `${p.patient.fullName} (${p.patient.patientNumber})` },
        { label: 'Doctor', render: (p) => p.doctor },
        {
          label: 'Medicines',
          render: (p) =>
            p.items.map((i, index) => (
              <div key={index}>
                {i.name} {i.strength}, {i.quantity}
              </div>
            )),
        },
        { label: 'Status', render: statusOf },
      ]}
      rowActions={(item, open) => (
        <button className="secondary" onClick={() => open('open', item)}>
          Open
        </button>
      )}
      renderDialog={({ item }, onSaved, onClose) => (
        <PrescriptionDialog id={item.id} onSaved={onSaved} onClose={onClose} />
      )}
    />
  );
}
