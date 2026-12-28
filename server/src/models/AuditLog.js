import mongoose from 'mongoose';

export const AUDIT_ACTIONS = ['create', 'update', 'delete', 'login', 'logout'];

// Deliberately has no free-form details field, so passwords and medical
// information can never end up in the log.
const auditLogSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    username: { type: String, required: true },
    action: { type: String, required: true, enum: AUDIT_ACTIONS },
    recordType: { type: String, required: true },
    recordId: { type: String, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

auditLogSchema.index({ createdAt: -1 });

export const AuditLog = mongoose.model('AuditLog', auditLogSchema);
