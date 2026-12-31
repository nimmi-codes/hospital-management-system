import mongoose from 'mongoose';
import { PERMISSIONS } from '../config/roles.js';
import { LabRequest } from '../models/LabRequest.js';
import { LabTest } from '../models/LabTest.js';
import { HttpError } from '../utils/errors.js';
import { paginate, searchFilter } from '../utils/pagination.js';
import { withTransaction } from '../utils/transaction.js';
import { recordAudit } from './auditService.js';
import { findPatient, findPatientIds } from './patientService.js';

// Steps follow one another. Completed and cancelled are final.
const NEXT_STATUSES = {
  requested: ['sample_collected', 'cancelled'],
  sample_collected: ['completed', 'cancelled'],
  completed: [],
  cancelled: [],
};

const POPULATE = [
  { path: 'patient', select: 'patientNumber fullName dateOfBirth gender' },
  { path: 'requestedBy collectedBy result.enteredBy earlierResults.enteredBy', select: 'fullName' },
];

const can = (user, permission) => user.role.permissions.includes(permission);

const canCancel = (user, request) =>
  can(user, PERMISSIONS.ENTER_LAB_RESULTS) || user._id.equals(request.requestedBy._id ?? request.requestedBy);

const toPublicResult = (r) => ({
  value: r.value,
  remarks: r.remarks,
  flag: r.flag,
  enteredBy: r.enteredBy.fullName,
  enteredAt: r.enteredAt,
  correctionReason: r.correctionReason,
});

function toPublicRequest(user, r) {
  const shown = {
    id: String(r._id),
    orderId: String(r.order),
    patient: { id: String(r.patient._id), patientNumber: r.patient.patientNumber, fullName: r.patient.fullName },
    name: r.name,
    sampleType: r.sampleType,
    unit: r.unit,
    normalLow: r.normalLow,
    normalHigh: r.normalHigh,
    status: r.status,
    requestedBy: r.requestedBy.fullName,
    requestedAt: r.createdAt,
    collectedBy: r.collectedBy?.fullName ?? null,
    collectedAt: r.collectedAt,
    canCancel: NEXT_STATUSES[r.status].includes('cancelled') && canCancel(user, r),
  };
  // Left out completely for users who may not see results, such as nurses.
  if (can(user, PERMISSIONS.VIEW_LAB_RESULTS)) {
    shown.result = r.result && toPublicResult(r.result);
    shown.earlierResults = r.earlierResults.map(toPublicResult);
    shown.version = r.earlierResults.length + 1;
  }
  return shown;
}

export async function listLabRequests(user, { q, page, limit, status }) {
  const filter = searchFilter(q, ['name']);
  if (q) filter.$or.push({ patient: { $in: await findPatientIds(q) } });
  if (status) filter.status = status;
  // Work still to be done is shown oldest first, everything else newest first.
  const order = ['requested', 'sample_collected'].includes(status) ? 1 : -1;
  const result = await paginate(
    LabRequest,
    filter,
    { page, limit },
    { sort: { createdAt: order, _id: order }, populate: POPULATE },
  );
  return { ...result, items: result.items.map((r) => toPublicRequest(user, r)) };
}

// Completed results of one patient, newest first, for View History.
export async function listPatientResults(user, { patientId, page, limit }) {
  const result = await paginate(
    LabRequest,
    { patient: patientId, status: 'completed' },
    { page, limit },
    { sort: { 'result.enteredAt': -1, _id: -1 }, populate: POPULATE },
  );
  return { ...result, items: result.items.map((r) => toPublicRequest(user, r)) };
}

// Everything on the printable report of tests that were requested together.
export async function getLabReport(user, orderId) {
  const requests = await LabRequest.find({ order: orderId, status: { $ne: 'cancelled' } })
    .sort({ name: 1, _id: 1 })
    .populate(POPULATE)
    .lean();
  const completed = requests.filter((r) => r.status === 'completed');
  if (completed.length === 0) throw new HttpError(404, 'There are no completed results for this report yet');

  const [{ patient, requestedBy, createdAt }] = completed;
  return {
    patient: {
      id: String(patient._id),
      patientNumber: patient.patientNumber,
      fullName: patient.fullName,
      dateOfBirth: patient.dateOfBirth,
      gender: patient.gender,
    },
    requestedBy: requestedBy.fullName,
    requestedAt: createdAt,
    tests: completed.map((r) => toPublicRequest(user, r)),
    pendingTests: requests.filter((r) => r.status !== 'completed').map((r) => r.name),
  };
}

export function requestLabTests(actor, { patientId, testIds }) {
  return withTransaction(async (session) => {
    await findPatient(patientId, session);
    const tests = await LabTest.find({ _id: { $in: testIds }, active: true }).session(session);
    if (tests.length !== testIds.length) {
      const message = 'Choose active lab tests only';
      throw new HttpError(400, message, { code: 'VALIDATION', fields: { testIds: message } });
    }

    const order = new mongoose.Types.ObjectId();
    const requests = await LabRequest.create(
      tests.map(({ _id, name, sampleType, unit, normalLow, normalHigh, priceCents }) => ({
        order,
        patient: patientId,
        test: _id,
        name,
        sampleType,
        unit,
        normalLow,
        normalHigh,
        priceCents,
        requestedBy: actor._id,
      })),
      { session, ordered: true },
    );
    for (const request of requests) {
      await recordAudit({ actor, action: 'create', recordType: 'LabRequest', recordId: request._id }, session);
      await request.populate(POPULATE);
    }
    return requests.map((r) => toPublicRequest(actor, r));
  });
}

// Loads a request, lets `change` alter it, then saves and audits it. Two changes
// at once conflict; MongoDB retries the second, which then sees the new status.
function changeRequest(actor, id, change) {
  return withTransaction(async (session) => {
    const request = await LabRequest.findById(id).session(session);
    if (!request) throw new HttpError(404, 'Lab request not found');
    change(request);
    await request.save({ session });
    await recordAudit({ actor, action: 'update', recordType: 'LabRequest', recordId: id }, session);
    await request.populate(POPULATE);
    return toPublicRequest(actor, request);
  });
}

function moveTo(request, status) {
  if (!NEXT_STATUSES[request.status].includes(status)) {
    const label = (value) => value.replace('_', ' ');
    throw new HttpError(409, `This test is ${label(request.status)} and cannot be changed to ${label(status)}`);
  }
  request.status = status;
}

const flagOf = (value, { normalLow, normalHigh }) => {
  if (normalLow !== null && value < normalLow) return 'low';
  if (normalHigh !== null && value > normalHigh) return 'high';
  return 'normal';
};

const makeResult = (actor, request, { value, remarks }, correctionReason = '') => ({
  value,
  remarks,
  flag: flagOf(value, request),
  enteredBy: actor._id,
  enteredAt: new Date(),
  correctionReason,
});

export const collectSample = (actor, id) =>
  changeRequest(actor, id, (request) => {
    moveTo(request, 'sample_collected');
    request.set({ collectedBy: actor._id, collectedAt: new Date() });
  });

export const enterResult = (actor, id, data) =>
  changeRequest(actor, id, (request) => {
    moveTo(request, 'completed');
    request.result = makeResult(actor, request, data);
  });

export const correctResult = (actor, id, { reason, version, ...data }) =>
  changeRequest(actor, id, (request) => {
    if (request.status !== 'completed') throw new HttpError(409, 'Only a completed result can be corrected');
    if (request.earlierResults.length + 1 !== version) {
      throw new HttpError(409, 'Someone else has corrected this result. Close this form and open it again.');
    }
    request.earlierResults.push(request.result.toObject());
    request.result = makeResult(actor, request, data, reason);
  });

export const cancelLabRequest = (actor, id) =>
  changeRequest(actor, id, (request) => {
    if (!canCancel(actor, request)) {
      throw new HttpError(403, 'Only the doctor who requested this test can cancel it', { code: 'FORBIDDEN' });
    }
    moveTo(request, 'cancelled');
  });
