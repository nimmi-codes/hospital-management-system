import { admitPatient, dischargePatient, listAdmissions } from '../services/admissionService.js';
import { admissionListSchema, admitSchema, dischargeSchema, idSchema } from '../validators/medicalSchemas.js';
import { validate } from '../validators/validate.js';

export async function getAdmissions(req, res) {
  res.json(await listAdmissions(validate(admissionListSchema, req.query)));
}

export async function postAdmission(req, res) {
  const admission = await admitPatient(req.user, validate(admitSchema, req.body));
  res.status(201).json({ admission });
}

export async function postDischarge(req, res) {
  const id = validate(idSchema, req.params.id);
  res.json({ admission: await dischargePatient(req.user, id, validate(dischargeSchema, req.body)) });
}
