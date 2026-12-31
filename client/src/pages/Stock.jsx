import { useState } from 'react';
import { api } from '../api.js';
import { useAuth } from '../auth/AuthContext.jsx';
import Field from '../components/Field.jsx';
import FormModal from '../components/FormModal.jsx';
import Picker, { medicineOption } from '../components/Picker.jsx';
import ResourcePage from '../components/ResourcePage.jsx';
import { useForm } from '../components/useForm.js';
import { formatDate, todayIn } from '../format.js';

function ReceiveForm({ onSaved, onClose }) {
  const today = todayIn(useAuth().timezone);
  const { form, set, bind } = useForm({
    medicineId: '',
    batchNumber: '',
    quantity: '',
    expiryDate: '',
    receivedOn: today,
  });
  const save = async () => {
    await api('/stock/batches', { method: 'POST', body: { ...form, quantity: Number(form.quantity) } });
    onSaved('Stock received.');
  };

  return (
    <FormModal title="Receive stock" submitLabel="Receive" onSubmit={save} onClose={onClose}>
      {(errors) => (
        <>
          <Picker
            label="Medicine"
            path="/medicines"
            toOption={medicineOption}
            value={form.medicineId}
            onChange={(id) => set('medicineId', id)}
            error={errors.medicineId}
          />
          <Field label="Batch number" error={errors.batchNumber}>
            <input {...bind('batchNumber')} />
          </Field>
          <Field label="Quantity" error={errors.quantity}>
            <input type="number" min="1" {...bind('quantity')} />
          </Field>
          <Field label="Expiry date" error={errors.expiryDate}>
            <input type="date" min={today} {...bind('expiryDate')} />
          </Field>
          <Field label="Received date" error={errors.receivedOn}>
            <input type="date" max={today} {...bind('receivedOn')} />
          </Field>
        </>
      )}
    </FormModal>
  );
}

function AdjustForm({ item, onSaved, onClose }) {
  const { form, bind } = useForm({ change: '', reason: '' });
  const save = async () => {
    await api(`/stock/batches/${item.id}/adjust`, {
      method: 'POST',
      body: { change: Number(form.change), reason: form.reason },
    });
    onSaved('Stock adjusted.');
  };

  return (
    <FormModal title={`Adjust batch ${item.batchNumber}`} submitLabel="Adjust" onSubmit={save} onClose={onClose}>
      {(errors) => (
        <>
          <p>
            {item.medicine.name} {item.medicine.strength}. In this batch now: {item.quantity}.
          </p>
          <Field label="Change" error={errors.change} hint="For example -5 to remove five, or 5 to add five.">
            <input type="number" {...bind('change')} />
          </Field>
          <Field label="Reason" error={errors.reason}>
            <input {...bind('reason')} />
          </Field>
        </>
      )}
    </FormModal>
  );
}

export default function Stock() {
  const [expiry, setExpiry] = useState('');

  return (
    <ResourcePage
      title="Stock"
      path="/stock/batches"
      newLabel="Receive stock"
      searchPlaceholder="Search by medicine or batch number"
      filters={{ expiry }}
      filterControls={(resetPage) => (
        <select
          aria-label="Filter by expiry"
          value={expiry}
          onChange={(e) => {
            resetPage();
            setExpiry(e.target.value);
          }}
        >
          <option value="">All batches</option>
          <option value="expiring">Expiring within 30 days</option>
          <option value="expired">Expired</option>
        </select>
      )}
      columns={[
        { label: 'Medicine', render: (b) => `${b.medicine.name} ${b.medicine.strength} (${b.medicine.form})` },
        { label: 'Batch', render: (b) => b.batchNumber },
        { label: 'Quantity', render: (b) => b.quantity },
        {
          label: 'Expires',
          render: (b) => (
            <span className={b.expired ? 'flag' : undefined}>
              {formatDate(b.expiryDate)}
              {b.expired && ' (Expired)'}
            </span>
          ),
        },
        { label: 'Received', render: (b) => formatDate(b.receivedOn) },
      ]}
      rowActions={(item, open) => (
        <button className="secondary" onClick={() => open('adjust', item)}>
          Adjust
        </button>
      )}
      renderDialog={({ type, item }, onSaved, onClose) =>
        type === 'adjust' ? (
          <AdjustForm item={item} onSaved={onSaved} onClose={onClose} />
        ) : (
          <ReceiveForm onSaved={onSaved} onClose={onClose} />
        )
      }
    />
  );
}
