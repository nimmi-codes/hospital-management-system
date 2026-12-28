import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import mongoose from 'mongoose';
import { PatientDocument } from '../models/PatientDocument.js';
import { HttpError } from '../utils/errors.js';
import { detectContentType } from '../utils/fileType.js';
import { paginate } from '../utils/pagination.js';
import { withTransaction } from '../utils/transaction.js';
import { recordAudit } from './auditService.js';
import { findPatient } from './patientService.js';

const POPULATE = { path: 'uploadedBy', select: 'fullName' };

const bucket = () => new mongoose.mongo.GridFSBucket(mongoose.connection.db, { bucketName: 'documentFiles' });

// GridFS stores a file in pieces of this size. Handing them over one at a time
// saves them in turn, instead of opening a new connection for each at once.
const PIECE_BYTES = 255 * 1024;

function* inPieces(content) {
  for (let i = 0; i < content.length; i += PIECE_BYTES) yield content.subarray(i, i + PIECE_BYTES);
}

const toPublicDocument = (d) => ({
  id: String(d._id),
  fileName: d.fileName,
  contentType: d.contentType,
  size: d.size,
  uploadedBy: d.uploadedBy.fullName,
  createdAt: d.createdAt,
});

export async function listDocuments(patientId, { page, limit }) {
  await findPatient(patientId);
  const result = await paginate(
    PatientDocument,
    { patient: patientId },
    { page, limit },
    { sort: { createdAt: -1, _id: -1 }, populate: POPULATE },
  );
  return { ...result, items: result.items.map(toPublicDocument) };
}

export async function addDocument(actor, patientId, { fileName, content }) {
  const contentType = detectContentType(content, fileName);
  if (!contentType) throw new HttpError(415, 'Only real PDF, JPG and PNG files can be uploaded');
  await findPatient(patientId);

  // GridFS cannot take part in a transaction, so the file is stored first and
  // removed again if saving its details fails.
  const files = bucket();
  const upload = files.openUploadStream(fileName, { chunkSizeBytes: PIECE_BYTES });
  await pipeline(Readable.from(inPieces(content)), upload);
  try {
    return await withTransaction(async (session) => {
      const [document] = await PatientDocument.create(
        [{ patient: patientId, fileId: upload.id, fileName, contentType, size: content.length, uploadedBy: actor._id }],
        { session },
      );
      await recordAudit(
        { actor, action: 'create', recordType: 'PatientDocument', recordId: document._id },
        session,
      );
      await document.populate(POPULATE);
      return toPublicDocument(document);
    });
  } catch (error) {
    await files.delete(upload.id).catch((failure) => console.error(failure));
    throw error;
  }
}

// The document must belong to the patient in the address.
export async function openDocument(patientId, documentId) {
  const document = await PatientDocument.findOne({ _id: documentId, patient: patientId });
  if (!document) throw new HttpError(404, 'Document not found');
  return { document, stream: bucket().openDownloadStream(document.fileId) };
}
