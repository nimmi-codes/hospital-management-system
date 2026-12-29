import { Counter } from '../models/Counter.js';
import { Patient } from '../models/Patient.js';
import { HttpError } from '../utils/errors.js';
import { paginate, searchFilter } from '../utils/pagination.js';
import { withTransaction } from '../utils/transaction.js';
import { recordAudit } from './auditService.js';

const toPublicPatient = (p) => ({
  id: String(p._id),
  patientNumber: p.patientNumber,
  fullName: p.fullName,
  dateOfBirth: p.dateOfBirth,
  gender: p.gender,
  phone: p.phone,
  address: p.address,
});

const digitsOf = (text) => text.replace(/\D/g, '');

// MongoDB applies $inc to one document at a time, so two registrations can never
// get the same number. It runs outside the transaction so they do not wait for
// each other; a registration that then fails leaves a gap, never a duplicate.
async function nextPatientNumber() {
  const { value } = await Counter.findOneAndUpdate(
    { _id: 'patientNumber' },
    { $inc: { value: 1 } },
    { upsert: true, returnDocument: 'after' },
  );
  return `P${String(value).padStart(6, '0')}`;
}

function patientFilter(q) {
  const filter = searchFilter(q, ['patientNumber', 'fullName']);
  // Compare digits only. The leading 0 is dropped so 071… also finds +94 71….
  if (/^[+\d ()-]+$/.test(q)) {
    const digits = digitsOf(q).replace(/^0/, '');
    if (digits.length >= 3) filter.$or.push({ phoneDigits: new RegExp(digits) });
  }
  return filter;
}

export async function listPatients({ q, page, limit }) {
  const result = await paginate(Patient, patientFilter(q), { page, limit }, { sort: { fullName: 1, _id: 1 } });
  return { ...result, items: result.items.map(toPublicPatient) };
}

// IDs of matching patients, for searching related lists.
export const findPatientIds = (q) => Patient.find(patientFilter(q)).distinct('_id');

export async function findPatient(id, session = null) {
  const patient = await Patient.findById(id).session(session);
  if (!patient) throw new HttpError(404, 'Patient not found');
  return patient;
}

export const getPatient = async (id) => toPublicPatient(await findPatient(id));

export async function createPatient(actor, data) {
  const patientNumber = await nextPatientNumber();
  return withTransaction(async (session) => {
    const [patient] = await Patient.create(
      [{ ...data, patientNumber, phoneDigits: digitsOf(data.phone) }],
      { session },
    );
    await recordAudit({ actor, action: 'create', recordType: 'Patient', recordId: patient._id }, session);
    return toPublicPatient(patient);
  });
}

export function updatePatient(actor, id, changes) {
  return withTransaction(async (session) => {
    const patient = await findPatient(id, session);
    patient.set(changes);
    patient.phoneDigits = digitsOf(patient.phone);
    await patient.save({ session });
    await recordAudit({ actor, action: 'update', recordType: 'Patient', recordId: id }, session);
    return toPublicPatient(patient);
  });
}
