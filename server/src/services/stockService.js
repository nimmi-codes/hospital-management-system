import { Medicine } from '../models/Medicine.js';
import { StockBatch } from '../models/StockBatch.js';
import { StockMovement } from '../models/StockMovement.js';
import { rejectDuplicates } from '../utils/duplicate.js';
import { HttpError } from '../utils/errors.js';
import { paginate, searchFilter } from '../utils/pagination.js';
import { addDays, today } from '../utils/time.js';
import { withTransaction } from '../utils/transaction.js';
import { recordAudit } from './auditService.js';

export const EXPIRY_WARNING_DAYS = 30;

const DUPLICATES = { medicine: ['batchNumber', 'This batch was just added by someone else. Try again.'] };
const POPULATE = { path: 'medicine', select: 'name strength form' };

const toPublicBatch = (b) => ({
  id: String(b._id),
  medicine: { id: String(b.medicine._id), name: b.medicine.name, strength: b.medicine.strength, form: b.medicine.form },
  batchNumber: b.batchNumber,
  quantity: b.quantity,
  expiryDate: b.expiryDate,
  receivedOn: b.receivedOn,
  expired: b.expiryDate < today(),
});

const fail = (field, message) => {
  throw new HttpError(400, message, { code: 'VALIDATION', fields: { [field]: message } });
};

const findMedicineIds = (q) => Medicine.find(searchFilter(q, ['name'])).distinct('_id');

// Batches that can be dispensed: in stock and not past their expiry date.
const usable = () => ({ quantity: { $gt: 0 }, expiryDate: { $gte: today() } });

// Usable quantity per medicine ID.
export async function usableStock(medicineIds) {
  const totals = await StockBatch.aggregate([
    { $match: { medicine: { $in: medicineIds }, ...usable() } },
    { $group: { _id: '$medicine', quantity: { $sum: '$quantity' } } },
  ]);
  return new Map(totals.map((t) => [String(t._id), t.quantity]));
}

// All batches, or only those still in stock that have expired or soon will.
export async function listBatches({ q, page, limit, expiry }) {
  const filter = searchFilter(q, ['batchNumber']);
  if (q) filter.$or.push({ medicine: { $in: await findMedicineIds(q) } });
  if (expiry) {
    const day = today();
    filter.quantity = { $gt: 0 };
    filter.expiryDate = expiry === 'expired' ? { $lt: day } : { $gte: day, $lte: addDays(day, EXPIRY_WARNING_DAYS) };
  }
  const result = await paginate(
    StockBatch,
    filter,
    { page, limit },
    { sort: { expiryDate: 1, _id: 1 }, populate: POPULATE },
  );
  return { ...result, items: result.items.map(toPublicBatch) };
}

// Active medicines whose usable stock is at or below their low-stock level.
export async function listLowStock({ page, limit }) {
  const [{ items, count }] = await Medicine.aggregate([
    { $match: { active: true } },
    {
      $lookup: {
        from: StockBatch.collection.name,
        localField: '_id',
        foreignField: 'medicine',
        pipeline: [{ $match: usable() }, { $group: { _id: null, quantity: { $sum: '$quantity' } } }],
        as: 'batches',
      },
    },
    {
      $set: {
        stock: { $ifNull: [{ $first: '$batches.quantity' }, 0] },
        lowStockLevel: { $ifNull: ['$lowStockLevel', 0] },
      },
    },
    { $match: { $expr: { $lte: ['$stock', '$lowStockLevel'] } } },
    { $sort: { stock: 1, key: 1 } },
    {
      $facet: {
        items: [{ $skip: (page - 1) * limit }, { $limit: limit }],
        count: [{ $count: 'total' }],
      },
    },
  ]);
  const total = count[0]?.total ?? 0;
  return {
    items: items.map((m) => ({
      id: String(m._id),
      name: m.name,
      strength: m.strength,
      form: m.form,
      stock: m.stock,
      lowStockLevel: m.lowStockLevel,
    })),
    total,
    page,
    pages: Math.max(1, Math.ceil(total / limit)),
  };
}

export async function listMovements({ q, page, limit }) {
  const filter = q ? { medicine: { $in: await findMedicineIds(q) } } : {};
  const result = await paginate(
    StockMovement,
    filter,
    { page, limit },
    {
      sort: { createdAt: -1, _id: -1 },
      populate: [POPULATE, { path: 'batch', select: 'batchNumber' }, { path: 'user', select: 'fullName' }],
    },
  );
  return {
    ...result,
    items: result.items.map((m) => ({
      id: String(m._id),
      medicine: `${m.medicine.name} ${m.medicine.strength}`,
      batchNumber: m.batch.batchNumber,
      type: m.type,
      change: m.change,
      balance: m.balance,
      reason: m.reason,
      user: m.user.fullName,
      createdAt: m.createdAt,
    })),
  };
}

// The only way a batch's quantity changes. The filter makes the database refuse
// a change that would go below zero, and each change is written to the history.
async function changeQuantity(actor, batch, change, details, session) {
  const updated = await StockBatch.findOneAndUpdate(
    { _id: batch._id, quantity: { $gte: -change } },
    { $inc: { quantity: change } },
    { returnDocument: 'after', session },
  );
  if (!updated) fail('change', `There are only ${batch.quantity} in this batch`);
  await StockMovement.create(
    [{ medicine: batch.medicine, batch: batch._id, change, balance: updated.quantity, user: actor._id, ...details }],
    { session },
  );
  return updated;
}

// Adds a new batch, or more of a batch that is already there.
export function receiveStock(actor, { medicineId, batchNumber, quantity, expiryDate, receivedOn }) {
  return rejectDuplicates(DUPLICATES, () =>
    withTransaction(async (session) => {
      const medicine = await Medicine.findById(medicineId).session(session);
      if (!medicine?.active) fail('medicineId', 'Choose an active medicine');

      const batchKey = batchNumber.toLowerCase();
      let batch = await StockBatch.findOne({ medicine: medicineId, batchKey }).session(session);
      if (batch && batch.expiryDate !== expiryDate) {
        fail('expiryDate', `This batch is already recorded with the expiry date ${batch.expiryDate}`);
      }
      const action = batch ? 'update' : 'create';
      if (!batch) {
        [batch] = await StockBatch.create(
          [{ medicine: medicineId, batchNumber, batchKey, quantity: 0, expiryDate, receivedOn }],
          { session },
        );
      }
      const updated = await changeQuantity(actor, batch, quantity, { type: 'received' }, session);
      await recordAudit({ actor, action, recordType: 'StockBatch', recordId: batch._id }, session);
      await updated.populate(POPULATE);
      return toPublicBatch(updated);
    }),
  );
}

export function adjustStock(actor, id, { change, reason }) {
  return withTransaction(async (session) => {
    const batch = await StockBatch.findById(id).session(session);
    if (!batch) throw new HttpError(404, 'Batch not found');
    const updated = await changeQuantity(actor, batch, change, { type: 'adjusted', reason }, session);
    await recordAudit({ actor, action: 'update', recordType: 'StockBatch', recordId: id }, session);
    await updated.populate(POPULATE);
    return toPublicBatch(updated);
  });
}

// Takes up to `wanted` of a medicine for a prescription: the batch that expires
// first is used first, expired ones never. Returns how much was taken.
export async function takeStock(actor, { medicine, wanted, prescription }, session) {
  const batches = await StockBatch.find({ medicine, ...usable() })
    .sort({ expiryDate: 1, receivedOn: 1, _id: 1 })
    .session(session);
  let taken = 0;
  for (const batch of batches) {
    if (taken === wanted) break;
    const amount = Math.min(batch.quantity, wanted - taken);
    await changeQuantity(actor, batch, -amount, { type: 'dispensed', prescription }, session);
    await recordAudit({ actor, action: 'update', recordType: 'StockBatch', recordId: batch._id }, session);
    taken += amount;
  }
  return taken;
}
