import { pipeline } from 'node:stream/promises';
import { addDocument, listDocuments, openDocument } from '../services/documentService.js';
import { createPatient, getPatient, listPatients, updatePatient } from '../services/patientService.js';
import { HttpError } from '../utils/errors.js';
import {
  createPatientSchema,
  documentListSchema,
  fileNameSchema,
  idSchema,
  patientListSchema,
  updatePatientSchema,
} from '../validators/patientSchemas.js';
import { validate } from '../validators/validate.js';

export async function getPatients(req, res) {
  res.json(await listPatients(validate(patientListSchema, req.query)));
}

export async function getOnePatient(req, res) {
  res.json({ patient: await getPatient(validate(idSchema, req.params.id)) });
}

export async function postPatient(req, res) {
  const patient = await createPatient(req.user, validate(createPatientSchema, req.body));
  res.status(201).json({ patient });
}

export async function patchPatient(req, res) {
  const id = validate(idSchema, req.params.id);
  res.json({ patient: await updatePatient(req.user, id, validate(updatePatientSchema, req.body)) });
}

export async function getDocuments(req, res) {
  const id = validate(idSchema, req.params.id);
  res.json(await listDocuments(id, validate(documentListSchema, req.query)));
}

// The file name arrives URL-encoded in a header, because headers are ASCII only.
function readFileName(req) {
  try {
    return decodeURIComponent(req.get('x-file-name') ?? '');
  } catch {
    throw new HttpError(400, 'The file name is not valid');
  }
}

export async function postDocument(req, res) {
  const id = validate(idSchema, req.params.id);
  const fileName = validate(fileNameSchema, readFileName(req));
  const document = await addDocument(req.user, id, { fileName, content: req.body });
  res.status(201).json({ document });
}

export async function downloadDocument(req, res) {
  const id = validate(idSchema, req.params.id);
  const { document, stream } = await openDocument(id, validate(idSchema, req.params.documentId));
  // Always saved as a file and never run as a page on this site.
  res.attachment(document.fileName);
  res.set({
    'Content-Type': document.contentType,
    'Content-Length': String(document.size),
    'X-Content-Type-Options': 'nosniff',
  });
  try {
    await pipeline(stream, res);
  } catch (error) {
    // Also happens when the user cancels the download.
    if (error.code !== 'ERR_STREAM_PREMATURE_CLOSE') throw error;
  }
}
