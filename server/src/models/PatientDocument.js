import mongoose from 'mongoose';

// Details of an uploaded file. The file itself is in GridFS under `fileId`.
const patientDocumentSchema = new mongoose.Schema(
  {
    patient: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', required: true },
    fileId: { type: mongoose.Schema.Types.ObjectId, required: true },
    fileName: { type: String, required: true },
    contentType: { type: String, required: true },
    size: { type: Number, required: true },
    uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

patientDocumentSchema.index({ patient: 1, createdAt: -1 });

export const PatientDocument = mongoose.model('PatientDocument', patientDocumentSchema);
