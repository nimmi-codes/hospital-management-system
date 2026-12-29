import { beforeAll, describe, expect, it } from 'vitest';
import { Admission } from '../src/models/Admission.js';
import { AuditLog } from '../src/models/AuditLog.js';
import {
  app,
  attended,
  desk,
  doctor,
  NEXT_MONDAY,
  otherPatient,
  patient,
  TODAY,
  useAppointmentApp,
} from './appointmentSetup.js';
import { signedIn } from './helpers.js';

useAppointmentApp('admissions');

let doc;
beforeAll(async () => {
  doc = await signedIn(app, 'doc1');
});

const tryAdmit = (extra = {}, client = desk) =>
  client.post('/api/admissions', {
    patientId: patient.id,
    doctorId: doctor.id,
    ward: 'Ward A',
    bed: '12',
    admittedOn: '2027-02-25',
    dailyCharge: '7500.50',
    ...extra,
  });
const admit = async (extra) => {
  const res = await tryAdmit(extra);
  expect(res.status, JSON.stringify(res.body)).toBe(201);
  return res.body.admission;
};
const discharge = (id, dischargedOn) => doc.post(`/api/admissions/${id}/discharge`, { dischargedOn });

describe('admissions', () => {
  it('admits a patient and stores the daily charge in cents', async () => {
    const admission = await admit();
    expect(admission).toMatchObject({ status: 'active', ward: 'Ward A', bed: '12', dailyChargeCents: 750050, days: null });
    expect(await AuditLog.countDocuments({ recordType: 'Admission', action: 'create' })).toBe(1);
  });

  it('refuses missing details and a future date', async () => {
    const res = await tryAdmit({ ward: ' ', bed: '', dailyCharge: '-5', admittedOn: NEXT_MONDAY });
    expect(res.status).toBe(400);
    expect(Object.keys(res.body.fields).sort()).toEqual(['admittedOn', 'bed', 'dailyCharge', 'ward']);
  });

  it('refuses a second active admission for a patient', async () => {
    await admit();
    const res = await tryAdmit({ bed: '13' });
    expect(res.status).toBe(409);
    expect(res.body.fields.patientId).toBe('This patient is already admitted');
  });

  it('refuses an occupied bed, however it is typed', async () => {
    await admit();
    const res = await tryAdmit({ patientId: otherPatient.id, ward: 'WARD  a' });
    expect(res.status).toBe(409);
    expect(res.body.fields.bed).toBe('That bed is already occupied');
    await admit({ patientId: otherPatient.id, ward: 'Ward B' });
  });

  it('lets only one of several simultaneous admissions through', async () => {
    const sameBed = await Promise.all([patient, otherPatient].map((p) => tryAdmit({ patientId: p.id })));
    expect(sameBed.map((r) => r.status).sort()).toEqual([201, 409]);
    await Admission.deleteMany({});
    const samePatient = await Promise.all(['1', '2', '3', '4'].map((bed) => tryAdmit({ bed })));
    expect(samePatient.map((r) => r.status).sort()).toEqual([201, 409, 409, 409]);
  });

  it.each([
    ['2027-02-25', TODAY, 4],
    ['2027-02-28', TODAY, 1],
    [TODAY, TODAY, 1],
  ])('discharge from %s to %s saves %i day(s)', async (admittedOn, dischargedOn, days) => {
    const { id } = await admit({ admittedOn });
    const res = await discharge(id, dischargedOn);
    expect(res.body.admission).toMatchObject({ status: 'discharged', dischargedOn, days });
    expect((await Admission.findById(id)).days).toBe(days);
  });

  it('frees the patient and the bed after discharge', async () => {
    const { id } = await admit();
    await discharge(id, TODAY);
    await admit({ admittedOn: TODAY });
    expect(await Admission.countDocuments()).toBe(2);
  });

  it('refuses a second discharge and bad discharge dates', async () => {
    const { id } = await admit();
    expect((await discharge(id, '2027-02-24')).status).toBe(400);
    expect((await discharge(id, NEXT_MONDAY)).status).toBe(400);
    expect((await discharge(id, TODAY)).status).toBe(200);
    expect((await discharge(id, TODAY)).status).toBe(409);
  });

  it('finds admissions by patient name, ward and status', async () => {
    const { id } = await admit();
    await admit({ patientId: otherPatient.id, ward: 'ICU' });
    await discharge(id, TODAY);
    const total = async (query) => (await desk.get(`/api/admissions?${query}`)).body.total;
    expect(await total('q=nimal')).toBe(1);
    expect(await total('q=icu')).toBe(1);
    expect(await total('status=active')).toBe(1);
    expect(await total(`patientId=${patient.id}`)).toBe(1);
  });
});

describe('inpatient and outpatient', () => {
  it('an appointment is outpatient until it leads to an admission', async () => {
    const appointment = await attended();
    const type = async () => (await desk.get(`/api/appointments?patientId=${patient.id}`)).body.items[0].visitType;
    expect(await type()).toBe('outpatient');
    await admit({ appointmentId: String(appointment._id) });
    expect(await type()).toBe('inpatient');
  });

  it('refuses an appointment that was not attended or is someone else’s', async () => {
    const missed = await attended({ status: 'no_show' });
    expect((await tryAdmit({ appointmentId: String(missed._id) })).status).toBe(400);
    const theirs = await attended({ patient: otherPatient.id, startMinute: 600 });
    expect((await tryAdmit({ appointmentId: String(theirs._id) })).status).toBe(400);
  });
});
