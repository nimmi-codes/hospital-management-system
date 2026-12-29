import { Medicine } from '../models/Medicine.js';
import { rejectDuplicates } from '../utils/duplicate.js';
import { HttpError } from '../utils/errors.js';
import { paginate, searchFilter } from '../utils/pagination.js';
import { withTransaction } from '../utils/transaction.js';
import { recordAudit } from './auditService.js';

const DUPLICATES = { key: ['name', 'That medicine, strength and form already exists'] };

const keyOf = ({ name, strength, form }) => [name, strength, form].join('|').toLowerCase();

const toPublicMedicine = (m) => ({
  id: String(m._id),
  name: m.name,
  strength: m.strength,
  form: m.form,
  unitPriceCents: m.unitPriceCents,
  active: m.active,
});

export async function listMedicines({ q, page, limit, activeOnly }) {
  const filter = searchFilter(q, ['name']);
  if (activeOnly === 'true') filter.active = true;
  const result = await paginate(Medicine, filter, { page, limit }, { sort: { key: 1 } });
  return { ...result, items: result.items.map(toPublicMedicine) };
}

export function createMedicine(actor, { unitPrice, ...data }) {
  return rejectDuplicates(DUPLICATES, () =>
    withTransaction(async (session) => {
      const [medicine] = await Medicine.create([{ ...data, key: keyOf(data), unitPriceCents: unitPrice }], {
        session,
      });
      await recordAudit({ actor, action: 'create', recordType: 'Medicine', recordId: medicine._id }, session);
      return toPublicMedicine(medicine);
    }),
  );
}

export function updateMedicine(actor, id, { unitPrice, ...changes }) {
  return rejectDuplicates(DUPLICATES, () =>
    withTransaction(async (session) => {
      const medicine = await Medicine.findById(id).session(session);
      if (!medicine) throw new HttpError(404, 'Medicine not found');
      medicine.set(changes);
      if (unitPrice !== undefined) medicine.unitPriceCents = unitPrice;
      medicine.key = keyOf(medicine);
      await medicine.save({ session });
      await recordAudit({ actor, action: 'update', recordType: 'Medicine', recordId: id }, session);
      return toPublicMedicine(medicine);
    }),
  );
}
