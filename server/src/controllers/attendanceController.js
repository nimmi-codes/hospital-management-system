import { createAttendance, listAttendance, updateAttendance } from '../services/attendanceService.js';
import {
  attendanceListSchema,
  createAttendanceSchema,
  idSchema,
  updateAttendanceSchema,
} from '../validators/staffSchemas.js';
import { validate } from '../validators/validate.js';

export async function getAttendance(req, res) {
  res.json(await listAttendance(validate(attendanceListSchema, req.query)));
}

export async function postAttendance(req, res) {
  const attendance = await createAttendance(req.user, validate(createAttendanceSchema, req.body));
  res.status(201).json({ attendance });
}

export async function patchAttendance(req, res) {
  const id = validate(idSchema, req.params.id);
  res.json({ attendance: await updateAttendance(req.user, id, validate(updateAttendanceSchema, req.body)) });
}
