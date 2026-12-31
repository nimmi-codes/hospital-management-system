import { PERMISSIONS } from '../config/roles.js';
import { Admission } from '../models/Admission.js';
import { Appointment } from '../models/Appointment.js';
import { MedicalRecord } from '../models/MedicalRecord.js';
import { MedicalRecordVersion } from '../models/MedicalRecordVersion.js';
import { Medicine } from '../models/Medicine.js';
import { Prescription } from '../models/Prescription.js';
import { rejectDuplicates } from '../utils/duplicate.js';
import { HttpError } from '../utils/errors.js';
import { paginate } from '../utils/pagination.js';
import { today } from '../utils/time.js';
import { withTransaction } from '../utils/transaction.js';
import { findAdmittedAppointments } from './admissionService.js';
import { recordAudit } from './auditService.js';
import { findOwnDoctor, requireOwnDoctor } from './doctorService.js';

const DUPLICATES = { appointment: ['visit', 'This appointment already has a medical record. Edit that one instead.'] };
const ATTENDED = ['checked_in', 'completed'];

const POPULATE = [
  { path: 'patient', select: 'patientNumber fullName dateOfBirth gender' },
  { path: 'doctor', select: 'specialization employee', populate: { path: 'employee', select: 'fullName' } },
  { path: 'savedBy', select: 'fullName' },
];

const toPublicItem = (i) => ({
  medicineId: String(i.medicine),
  name: i.name,
  strength: i.strength,
  form: i.form,
  dose: i.dose,
  frequency: i.frequency,
  duration: i.duration,
  quantity: i.quantity,
  dispensedQuantity: i.dispensedQuantity ?? 0,
});

// The doctor behind the login. Null only for an administrator without one.
const doctorOf = (user) =>
  user.role.permissions.includes(PERMISSIONS.WRITE_ANY_RECORD) ? findOwnDoctor(user) : requireOwnDoctor(user);

const canWriteAny = (user) => user.role.permissions.includes(PERMISSIONS.WRITE_ANY_RECORD);

// Adds what is stored elsewhere (prescriptions, visit type) to loaded records.
async function toPublicRecords(user, records) {
  const [prescriptions, admitted, ownDoctor] = await Promise.all([
    Prescription.find({ record: { $in: records.map((r) => r._id) }, status: { $ne: 'cancelled' } }).lean(),
    findAdmittedAppointments(records.map((r) => r.appointment).filter(Boolean)),
    findOwnDoctor(user),
  ]);
  const byRecord = new Map(prescriptions.map((p) => [String(p.record), p]));
  const canWrite = user.role.permissions.includes(PERMISSIONS.WRITE_RECORDS);

  return records.map((r) => {
    const prescription = byRecord.get(String(r._id));
    const inpatient = r.admission || admitted.has(String(r.appointment));
    return {
      id: String(r._id),
      patient: {
        id: String(r.patient._id),
        patientNumber: r.patient.patientNumber,
        fullName: r.patient.fullName,
        dateOfBirth: r.patient.dateOfBirth,
        gender: r.patient.gender,
      },
      doctor: { fullName: r.doctor.employee.fullName, specialization: r.doctor.specialization },
      visitType: inpatient ? 'inpatient' : 'outpatient',
      visitDate: r.visitDate,
      diagnosis: r.diagnosis,
      treatment: r.treatment,
      notes: r.notes,
      prescription: prescription
        ? { status: prescription.status, items: prescription.items.map(toPublicItem) }
        : null,
      version: r.version,
      savedBy: r.savedBy.fullName,
      savedAt: r.savedAt,
      canEdit: canWrite && (canWriteAny(user) || Boolean(ownDoctor?._id.equals(r.doctor._id))),
    };
  });
}

export async function listRecords(user, { patientId, page, limit }) {
  const result = await paginate(
    MedicalRecord,
    { patient: patientId },
    { page, limit },
    { sort: { visitDate: -1, createdAt: -1, _id: -1 }, populate: POPULATE },
  );
  return { ...result, items: await toPublicRecords(user, result.items) };
}

// One record with its earlier versions, newest first.
export async function getRecord(user, id) {
  const record = await MedicalRecord.findById(id).populate(POPULATE).lean();
  if (!record) throw new HttpError(404, 'Medical record not found');
  const [[current], versions] = await Promise.all([
    toPublicRecords(user, [record]),
    MedicalRecordVersion.find({ record: id }).sort({ version: -1 }).populate('savedBy', 'fullName').lean(),
  ]);
  return {
    ...current,
    earlierVersions: versions.map((v) => ({
      version: v.version,
      diagnosis: v.diagnosis,
      treatment: v.treatment,
      notes: v.notes,
      prescription: v.prescription.map(toPublicItem),
      savedBy: v.savedBy.fullName,
      savedAt: v.savedAt,
    })),
  };
}

// Visits of a patient this user can write a record for: attended appointments
// without a record (a doctor's own only) and admissions.
export async function listVisits(user, { patientId }) {
  const doctor = await doctorOf(user);
  const [appointments, admissions] = await Promise.all([
    Appointment.find({
      patient: patientId,
      status: { $in: ATTENDED },
      ...(!canWriteAny(user) && { doctor: doctor._id }),
    })
      .sort({ date: -1, startMinute: -1 })
      .lean(),
    Admission.find({ patient: patientId }).sort({ admittedOn: -1 }).lean(),
  ]);
  const written = new Set(
    (await MedicalRecord.distinct('appointment', { appointment: { $in: appointments.map((a) => a._id) } })).map(String),
  );
  return {
    appointments: appointments
      .filter((a) => !written.has(String(a._id)))
      .map((a) => ({ id: String(a._id), date: a.date })),
    admissions: admissions.map((a) => ({
      id: String(a._id),
      admittedOn: a.admittedOn,
      dischargedOn: a.dischargedOn,
      ward: a.ward,
      bed: a.bed,
    })),
  };
}

const visitError = (message) =>
  new HttpError(400, message, { code: 'VALIDATION', fields: { visit: message } });

// The patient, doctor and date come from the visit, never from the request.
async function readVisit(user, doctor, { appointmentId, admissionId }, session) {
  if (appointmentId) {
    const appointment = await Appointment.findOne({
      _id: appointmentId,
      ...(!canWriteAny(user) && { doctor: doctor._id }),
    }).session(session);
    if (!appointment) throw visitError('Choose one of your own appointments');
    if (!ATTENDED.includes(appointment.status)) throw visitError('The patient has not checked in for this appointment');
    return {
      patient: appointment.patient,
      doctor: appointment.doctor,
      appointment: appointment._id,
      visitDate: appointment.date,
    };
  }
  const admission = await Admission.findById(admissionId).session(session);
  if (!admission) throw visitError('Choose an existing admission');
  return {
    patient: admission.patient,
    doctor: doctor?._id ?? admission.doctor,
    admission: admission._id,
    visitDate: today(),
  };
}

// Looks up each medicine and copies its name. A deactivated one is accepted only
// if it was already on this record.
async function readItems(items, alreadyUsed, session) {
  const medicines = await Medicine.find({ _id: { $in: items.map((i) => i.medicineId) } }).session(session);
  const byId = new Map(medicines.map((m) => [String(m._id), m]));
  return items.map(({ medicineId, ...details }, index) => {
    const medicine = byId.get(medicineId);
    if (!medicine || !(medicine.active || alreadyUsed.has(medicineId))) {
      const message = 'Choose an active medicine';
      throw new HttpError(400, message, {
        code: 'VALIDATION',
        fields: { [`prescription.${index}.medicineId`]: message },
      });
    }
    const { name, strength, form } = medicine;
    return { medicine: medicine._id, name, strength, form, ...details };
  });
}

export async function createRecord(user, { appointmentId, admissionId, prescription, ...content }) {
  const doctor = await doctorOf(user);
  const id = await rejectDuplicates(DUPLICATES, () =>
    withTransaction(async (session) => {
      const visit = await readVisit(user, doctor, { appointmentId, admissionId }, session);
      const items = await readItems(prescription, new Set(), session);
      const [record] = await MedicalRecord.create(
        [{ ...visit, ...content, savedBy: user._id, savedAt: new Date() }],
        { session },
      );
      await recordAudit({ actor: user, action: 'create', recordType: 'MedicalRecord', recordId: record._id }, session);
      if (items.length) await savePrescription(user, record, null, items, session);
      return record._id;
    }),
  );
  return getRecord(user, id);
}

// Creates, updates or cancels the prescription so that it matches `items`.
async function savePrescription(user, record, existing, items, session) {
  const prescription =
    existing ?? new Prescription({ record: record._id, patient: record.patient, doctor: record.doctor });
  if (items.length) prescription.set({ items, status: 'pending' });
  else prescription.status = 'cancelled';
  prescription.revision += 1;
  await prescription.save({ session });
  await recordAudit(
    { actor: user, action: existing ? 'update' : 'create', recordType: 'Prescription', recordId: prescription._id },
    session,
  );
}

const samePrescription = (before, after) =>
  before.length === after.length &&
  before.every((old, i) =>
    ['medicine', 'dose', 'frequency', 'duration', 'quantity'].every((f) => String(old[f]) === String(after[i][f])),
  );

export async function updateRecord(user, id, { version, prescription, ...content }) {
  const doctor = await doctorOf(user);
  await withTransaction(async (session) => {
    const record = await MedicalRecord.findById(id).session(session);
    if (!record) throw new HttpError(404, 'Medical record not found');
    if (!canWriteAny(user) && !record.doctor.equals(doctor._id)) {
      throw new HttpError(403, 'Only the doctor who wrote this record can edit it', { code: 'FORBIDDEN' });
    }
    if (record.version !== version) {
      throw new HttpError(409, 'Someone else has edited this record. Close this form and open it again.');
    }

    const existing = await Prescription.findOne({ record: id }).session(session);
    const oldItems = existing && existing.status !== 'cancelled' ? existing.items : [];
    const items = await readItems(prescription, new Set(oldItems.map((i) => String(i.medicine))), session);

    // An unchanged prescription is left alone, so it keeps what was dispensed.
    const changed = !samePrescription(oldItems, items);
    if (changed && oldItems.some((i) => i.dispensedQuantity > 0)) {
      throw new HttpError(
        409,
        'The pharmacy has already dispensed from this prescription, so its medicines cannot be changed.',
      );
    }

    await MedicalRecordVersion.create(
      [
        {
          record: id,
          version: record.version,
          diagnosis: record.diagnosis,
          treatment: record.treatment,
          notes: record.notes,
          prescription: oldItems.map((i) => i.toObject()),
          savedBy: record.savedBy,
          savedAt: record.savedAt,
        },
      ],
      { session },
    );
    record.set({ ...content, version: version + 1, savedBy: user._id, savedAt: new Date() });
    await record.save({ session });
    await recordAudit({ actor: user, action: 'update', recordType: 'MedicalRecord', recordId: id }, session);
    if (changed) await savePrescription(user, record, existing, items, session);
  });
  return getRecord(user, id);
}
