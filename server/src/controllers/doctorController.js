import { createDoctor, listDoctors, saveSchedule, updateDoctor } from '../services/doctorService.js';
import {
  createDoctorSchema,
  doctorListSchema,
  idSchema,
  scheduleSchema,
  updateDoctorSchema,
} from '../validators/staffSchemas.js';
import { validate } from '../validators/validate.js';

export async function getDoctors(req, res) {
  res.json(await listDoctors(validate(doctorListSchema, req.query)));
}

export async function postDoctor(req, res) {
  const doctor = await createDoctor(req.user, validate(createDoctorSchema, req.body));
  res.status(201).json({ doctor });
}

export async function patchDoctor(req, res) {
  const id = validate(idSchema, req.params.id);
  res.json({ doctor: await updateDoctor(req.user, id, validate(updateDoctorSchema, req.body)) });
}

export async function putSchedule(req, res) {
  const id = validate(idSchema, req.params.id);
  const { schedule } = validate(scheduleSchema, req.body);
  res.json({ doctor: await saveSchedule(req.user, id, schedule) });
}
