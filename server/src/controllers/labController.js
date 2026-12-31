import * as requests from '../services/labRequestService.js';
import { createLabTest, listLabTests, updateLabTest } from '../services/labTestService.js';
import {
  correctionSchema,
  createLabTestSchema,
  idSchema,
  labRequestListSchema,
  labResultListSchema,
  labTestListSchema,
  requestTestsSchema,
  resultSchema,
  updateLabTestSchema,
} from '../validators/labSchemas.js';
import { validate } from '../validators/validate.js';

export async function getLabTests(req, res) {
  res.json(await listLabTests(validate(labTestListSchema, req.query)));
}

export async function postLabTest(req, res) {
  const labTest = await createLabTest(req.user, validate(createLabTestSchema, req.body));
  res.status(201).json({ labTest });
}

export async function patchLabTest(req, res) {
  const id = validate(idSchema, req.params.id);
  res.json({ labTest: await updateLabTest(req.user, id, validate(updateLabTestSchema, req.body)) });
}

export async function getLabRequests(req, res) {
  res.json(await requests.listLabRequests(req.user, validate(labRequestListSchema, req.query)));
}

export async function postLabRequests(req, res) {
  const items = await requests.requestLabTests(req.user, validate(requestTestsSchema, req.body));
  res.status(201).json({ items });
}

export async function postCollect(req, res) {
  res.json({ labRequest: await requests.collectSample(req.user, validate(idSchema, req.params.id)) });
}

export async function postResult(req, res) {
  const id = validate(idSchema, req.params.id);
  res.json({ labRequest: await requests.enterResult(req.user, id, validate(resultSchema, req.body)) });
}

export async function postCorrection(req, res) {
  const id = validate(idSchema, req.params.id);
  res.json({ labRequest: await requests.correctResult(req.user, id, validate(correctionSchema, req.body)) });
}

export async function postCancel(req, res) {
  res.json({ labRequest: await requests.cancelLabRequest(req.user, validate(idSchema, req.params.id)) });
}

export async function getPatientResults(req, res) {
  res.json(await requests.listPatientResults(req.user, validate(labResultListSchema, req.query)));
}

export async function getReport(req, res) {
  res.json({ report: await requests.getLabReport(req.user, validate(idSchema, req.params.orderId)) });
}
