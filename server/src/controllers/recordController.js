import { createRecord, getRecord, listRecords, listVisits, updateRecord } from '../services/recordService.js';
import {
  createRecordSchema,
  idSchema,
  recordListSchema,
  updateRecordSchema,
  visitListSchema,
} from '../validators/medicalSchemas.js';
import { validate } from '../validators/validate.js';

export async function getRecords(req, res) {
  res.json(await listRecords(req.user, validate(recordListSchema, req.query)));
}

export async function getOneRecord(req, res) {
  res.json({ record: await getRecord(req.user, validate(idSchema, req.params.id)) });
}

export async function getVisits(req, res) {
  res.json(await listVisits(req.user, validate(visitListSchema, req.query)));
}

export async function postRecord(req, res) {
  const record = await createRecord(req.user, validate(createRecordSchema, req.body));
  res.status(201).json({ record });
}

export async function putRecord(req, res) {
  const id = validate(idSchema, req.params.id);
  res.json({ record: await updateRecord(req.user, id, validate(updateRecordSchema, req.body)) });
}
