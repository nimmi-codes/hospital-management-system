import { api } from '../api.js';
import { useAuth } from '../auth/AuthContext.jsx';
import ActiveToggle, { StatusBadge } from '../components/ActiveToggle.jsx';
import Field from '../components/Field.jsx';
import FormModal from '../components/FormModal.jsx';
import ResourcePage from '../components/ResourcePage.jsx';
import { useForm } from '../components/useForm.js';
import { formatMoney, formatRange } from '../format.js';

function LabTestForm({ item, onSaved, onClose }) {
  const { currency } = useAuth();
  const { form, bind } = useForm({
    name: item?.name ?? '',
    sampleType: item?.sampleType ?? '',
    unit: item?.unit ?? '',
    normalLow: String(item?.normalLow ?? ''),
    normalHigh: String(item?.normalHigh ?? ''),
    price: item ? (item.priceCents / 100).toFixed(2) : '',
  });
  const save = async () => {
    await api(item ? `/lab/tests/${item.id}` : '/lab/tests', { method: item ? 'PATCH' : 'POST', body: form });
    onSaved(item ? 'Lab test updated.' : 'Lab test added.');
  };

  return (
    <FormModal title={item ? 'Edit lab test' : 'New lab test'} onSubmit={save} onClose={onClose}>
      {(errors) => (
        <>
          <Field label="Name" error={errors.name}>
            <input {...bind('name')} />
          </Field>
          <Field label="Sample type" error={errors.sampleType}>
            <input placeholder="Blood" {...bind('sampleType')} />
          </Field>
          <Field label="Unit" error={errors.unit}>
            <input placeholder="mmol/L" {...bind('unit')} />
          </Field>
          <Field label="Lowest normal value" error={errors.normalLow} hint="Leave empty if there is no lower limit.">
            <input inputMode="decimal" {...bind('normalLow')} />
          </Field>
          <Field label="Highest normal value" error={errors.normalHigh} hint="Leave empty if there is no upper limit.">
            <input inputMode="decimal" {...bind('normalHigh')} />
          </Field>
          <Field label={`Price (${currency})`} error={errors.price}>
            <input inputMode="decimal" {...bind('price')} />
          </Field>
        </>
      )}
    </FormModal>
  );
}

export default function LabTests() {
  const { currency } = useAuth();

  return (
    <ResourcePage
      title="Lab Tests"
      path="/lab/tests"
      newLabel="New lab test"
      searchPlaceholder="Search by name or sample type"
      columns={[
        { label: 'Name', render: (t) => t.name },
        { label: 'Sample type', render: (t) => t.sampleType },
        { label: 'Normal range', render: (t) => formatRange(t) },
        { label: 'Price', render: (t) => formatMoney(t.priceCents, currency) },
        { label: 'Status', render: (t) => <StatusBadge active={t.active} /> },
      ]}
      rowActions={(item, open) => (
        <>
          <button className="secondary" onClick={() => open('edit', item)}>
            Edit
          </button>
          <button className="secondary" onClick={() => open('active', item)}>
            {item.active ? 'Deactivate' : 'Activate'}
          </button>
        </>
      )}
      renderDialog={({ type, item }, onSaved, onClose) =>
        type === 'edit' ? (
          <LabTestForm item={item} onSaved={onSaved} onClose={onClose} />
        ) : (
          <ActiveToggle
            path={`/lab/tests/${item.id}`}
            name={item.name}
            active={item.active}
            warning="Doctors can no longer request it. Existing requests continue."
            onSaved={onSaved}
            onClose={onClose}
          />
        )
      }
    />
  );
}
