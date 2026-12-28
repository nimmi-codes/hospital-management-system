import * as service from '../services/appointmentService.js';
import {
  bookSchema,
  calendarSchema,
  doctorChoiceSchema,
  idSchema,
  patientAppointmentsSchema,
  rescheduleSchema,
  slotsSchema,
  statusSchema,
  summarySchema,
} from '../validators/appointmentSchemas.js';
import { validate } from '../validators/validate.js';

export async function getPatientAppointments(req, res) {
  res.json(await service.listPatientAppointments(req.user, validate(patientAppointmentsSchema, req.query)));
}

export async function getCalendar(req, res) {
  res.json(await service.listCalendar(req.user, validate(calendarSchema, req.query)));
}

export async function getSummary(req, res) {
  res.json(await service.summariseCalendar(req.user, validate(summarySchema, req.query)));
}

export async function getSlots(req, res) {
  res.json(await service.listFreeSlots(validate(slotsSchema, req.query)));
}

export async function getDoctorChoices(req, res) {
  res.json(await service.listDoctorChoices(validate(doctorChoiceSchema, req.query)));
}

export async function postAppointment(req, res) {
  const appointment = await service.bookAppointment(req.user, validate(bookSchema, req.body));
  res.status(201).json({ appointment });
}

export async function patchReschedule(req, res) {
  const id = validate(idSchema, req.params.id);
  res.json({ appointment: await service.rescheduleAppointment(req.user, id, validate(rescheduleSchema, req.body)) });
}

export async function patchStatus(req, res) {
  const id = validate(idSchema, req.params.id);
  res.json({ appointment: await service.changeStatus(req.user, id, validate(statusSchema, req.body)) });
}
