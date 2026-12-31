import { api } from '../api.js';
import { useAuth } from '../auth/AuthContext.jsx';
import ActiveToggle, { StatusBadge } from '../components/ActiveToggle.jsx';
import Field from '../components/Field.jsx';
import FormModal from '../components/FormModal.jsx';
import ResourcePage from '../components/ResourcePage.jsx';
import { useForm } from '../components/useForm.js';
import { capitalise, formatMoney } from '../format.js';

const FORMS = ['tablet', 'capsule', 'syrup', 'injection', 'cream', 'drops', 'inhaler', 'other'];

function MedicineForm({ item, onSaved, onClose }) {
  const { currency } = useAuth();
  const { form, bind } = useForm({
    name: item?.name ?? '',
    strength: item?.strength ?? '',
    form: item?.form ?? 'tablet',
    unitPrice: item ? (item.unitPriceCents / 100).toFixed(2) : '',
    lowStockLevel: String(item?.lowStockLevel ?? 0),
  });
  const save = async () => {
    const body = { ...form, lowStockLevel: Number(form.lowStockLevel) };
    await api(item ? `/medicines/${item.id}` : '/medicines', { method: item ? 'PATCH' : 'POST', body });
    onSaved(item ? 'Medicine updated.' : 'Medicine added.');
  };

  return (
    <FormModal title={item ? 'Edit medicine' : 'New medicine'} onSubmit={save} onClose={onClose}>
      {(errors) => (
        <>
          <Field label="Name" error={errors.name}>
            <input {...bind('name')} />
          </Field>
          <Field label="Strength" error={errors.strength}>
            <input placeholder="500 mg" {...bind('strength')} />
          </Field>
          <Field label="Form">
            <select {...bind('form')}>
              {FORMS.map((name) => (
                <option key={name} value={name}>
                  {capitalise(name)}
                </option>
              ))}
            </select>
          </Field>
          <Field label={`Unit price (${currency})`} error={errors.unitPrice}>
            <input inputMode="decimal" {...bind('unitPrice')} />
          </Field>
          <Field
            label="Low-stock level"
            error={errors.lowStockLevel}
            hint="You are warned when usable stock is at or below this quantity."
          >
            <input type="number" min="0" {...bind('lowStockLevel')} />
          </Field>
        </>
      )}
    </FormModal>
  );
}

export default function Medicines() {
  const { user, currency } = useAuth();
  const canManage = user.permissions.includes('medicines:manage');
  const canSeeStock = user.permissions.includes('stock:manage');

  return (
    <ResourcePage
      title="Medicines"
      path="/medicines"
      newLabel={canManage && 'New medicine'}
      searchPlaceholder="Search by name"
      columns={[
        { label: 'Name', render: (m) => m.name },
        { label: 'Strength', render: (m) => m.strength },
        { label: 'Form', render: (m) => capitalise(m.form) },
        { label: 'Unit price', render: (m) => formatMoney(m.unitPriceCents, currency) },
        ...(canSeeStock
          ? [
              {
                label: 'Usable stock',
                render: (m) => <span className={m.stock <= m.lowStockLevel ? 'flag' : undefined}>{m.stock}</span>,
              },
              { label: 'Low-stock level', render: (m) => m.lowStockLevel },
            ]
          : []),
        { label: 'Status', render: (m) => <StatusBadge active={m.active} /> },
      ]}
      rowActions={
        canManage &&
        ((item, open) => (
          <>
            <button className="secondary" onClick={() => open('edit', item)}>
              Edit
            </button>
            <button className="secondary" onClick={() => open('active', item)}>
              {item.active ? 'Deactivate' : 'Activate'}
            </button>
          </>
        ))
      }
      renderDialog={({ type, item }, onSaved, onClose) =>
        type === 'edit' ? (
          <MedicineForm item={item} onSaved={onSaved} onClose={onClose} />
        ) : (
          <ActiveToggle
            path={`/medicines/${item.id}`}
            name={item.name}
            active={item.active}
            warning="Doctors can no longer prescribe it. Existing prescriptions keep it."
            onSaved={onSaved}
            onClose={onClose}
          />
        )
      }
    />
  );
}
