import { LabTest } from '../models/LabTest.js';
import { rejectDuplicates } from '../utils/duplicate.js';
import { HttpError } from '../utils/errors.js';
import { paginate, searchFilter } from '../utils/pagination.js';
import { withTransaction } from '../utils/transaction.js';
import { recordAudit } from './auditService.js';

const DUPLICATES = { key: ['name', 'That test already exists for this sample type'] };

const keyOf = ({ name, sampleType }) => [name, sampleType].join('|').toLowerCase();

const toPublicLabTest = (t) => ({
  id: String(t._id),
  name: t.name,
  sampleType: t.sampleType,
  unit: t.unit,
  normalLow: t.normalLow,
  normalHigh: t.normalHigh,
  priceCents: t.priceCents,
  active: t.active,
});

function checkRange({ normalLow, normalHigh }) {
  let message;
  if (normalLow === null && normalHigh === null) message = 'Enter at least one end of the normal range';
  else if (normalLow !== null && normalHigh !== null && normalLow > normalHigh) {
    message = 'The highest normal value cannot be below the lowest';
  }
  if (message) throw new HttpError(400, message, { code: 'VALIDATION', fields: { normalHigh: message } });
}

export async function listLabTests({ q, page, limit, activeOnly }) {
  const filter = searchFilter(q, ['name', 'sampleType']);
  if (activeOnly === 'true') filter.active = true;
  const result = await paginate(LabTest, filter, { page, limit }, { sort: { key: 1 } });
  return { ...result, items: result.items.map(toPublicLabTest) };
}

export async function createLabTest(actor, { price, ...data }) {
  checkRange(data);
  return rejectDuplicates(DUPLICATES, () =>
    withTransaction(async (session) => {
      const [test] = await LabTest.create([{ ...data, key: keyOf(data), priceCents: price }], { session });
      await recordAudit({ actor, action: 'create', recordType: 'LabTest', recordId: test._id }, session);
      return toPublicLabTest(test);
    }),
  );
}

export function updateLabTest(actor, id, { price, ...changes }) {
  return rejectDuplicates(DUPLICATES, () =>
    withTransaction(async (session) => {
      const test = await LabTest.findById(id).session(session);
      if (!test) throw new HttpError(404, 'Lab test not found');
      test.set(changes);
      if (price !== undefined) test.priceCents = price;
      test.key = keyOf(test);
      checkRange(test);
      await test.save({ session });
      await recordAudit({ actor, action: 'update', recordType: 'LabTest', recordId: id }, session);
      return toPublicLabTest(test);
    }),
  );
}
