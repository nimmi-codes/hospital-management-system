import { Prescription } from '../models/Prescription.js';
import { HttpError } from '../utils/errors.js';
import { paginate } from '../utils/pagination.js';
import { withTransaction } from '../utils/transaction.js';
import { recordAudit } from './auditService.js';
import { findPatientIds } from './patientService.js';
import { takeStock, usableStock } from './stockService.js';

const POPULATE = [
  { path: 'patient', select: 'patientNumber fullName' },
  { path: 'doctor', select: 'employee', populate: { path: 'employee', select: 'fullName' } },
];

const dispensedOf = (item) => item.dispensedQuantity ?? 0;

// What the pharmacy sees. It holds nothing from the medical record, not even
// its ID. `stock` is only given for a single prescription.
const toPublicPrescription = (p, stock) => ({
  id: String(p._id),
  patient: { patientNumber: p.patient.patientNumber, fullName: p.patient.fullName },
  doctor: p.doctor.employee.fullName,
  prescribedAt: p.createdAt,
  status: p.status,
  revision: p.revision ?? 0,
  partlyDispensed: p.status === 'pending' && p.items.some((i) => dispensedOf(i) > 0),
  items: p.items.map((i) => ({
    name: i.name,
    strength: i.strength,
    form: i.form,
    dose: i.dose,
    frequency: i.frequency,
    duration: i.duration,
    quantity: i.quantity,
    dispensedQuantity: dispensedOf(i),
    ...(stock && { inStock: stock.get(String(i.medicine)) ?? 0 }),
  })),
});

export async function listPrescriptions({ q, page, limit, status }) {
  const filter = {};
  if (q) filter.patient = { $in: await findPatientIds(q) };
  if (status) filter.status = status;
  // Waiting patients first; otherwise newest first.
  const order = status === 'pending' ? 1 : -1;
  const result = await paginate(
    Prescription,
    filter,
    { page, limit },
    { sort: { createdAt: order, _id: order }, populate: POPULATE },
  );
  return { ...result, items: result.items.map((p) => toPublicPrescription(p)) };
}

export async function getPrescription(id) {
  const prescription = await Prescription.findById(id).populate(POPULATE).lean();
  if (!prescription) throw new HttpError(404, 'Prescription not found');
  return toPublicPrescription(prescription, await usableStock(prescription.items.map((i) => i.medicine)));
}

// Hands out what is still pending. Everything happens in one transaction. When
// two people dispense at once their writes conflict, and MongoDB runs the second
// again, which then finds the new revision and stops.
export async function dispensePrescription(actor, id, { revision, allowPartial }) {
  await withTransaction(async (session) => {
    const prescription = await Prescription.findById(id).session(session);
    if (!prescription) throw new HttpError(404, 'Prescription not found');
    if (prescription.status !== 'pending') {
      throw new HttpError(409, `This prescription is already ${prescription.status}`);
    }
    if (prescription.revision !== revision) {
      throw new HttpError(409, 'This prescription has changed. Close it and open it again.');
    }

    let given = 0;
    const short = [];
    for (const item of prescription.items) {
      const wanted = item.quantity - item.dispensedQuantity;
      if (wanted === 0) continue;
      const taken = await takeStock(actor, { medicine: item.medicine, wanted, prescription: id }, session);
      item.dispensedQuantity += taken;
      given += taken;
      if (taken < wanted) short.push(`${item.name} ${item.strength} (${taken} of ${wanted})`);
    }

    // Throwing undoes everything taken above.
    if (given === 0) throw new HttpError(409, 'None of the remaining medicines are in stock');
    if (short.length && !allowPartial) {
      throw new HttpError(409, `Stock is short: ${short.join(', ')}`, { code: 'SHORT_STOCK' });
    }

    if (!short.length) prescription.status = 'dispensed';
    prescription.revision += 1;
    await prescription.save({ session });
    await recordAudit({ actor, action: 'update', recordType: 'Prescription', recordId: id }, session);
  });
  return getPrescription(id);
}
