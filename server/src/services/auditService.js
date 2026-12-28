import { AuditLog } from '../models/AuditLog.js';
import { escapeRegex, paginate } from '../utils/pagination.js';

// `actor` is the user doing the action, or null for system scripts.
export async function recordAudit({ actor, action, recordType, recordId }, session) {
  const entry = {
    userId: actor?._id ?? null,
    username: actor?.username ?? 'system',
    action,
    recordType,
    recordId: String(recordId),
  };
  await AuditLog.create([entry], session ? { session } : {});
}

export function listAuditLogs({ q, action, page, limit }) {
  const filter = {};
  if (action) filter.action = action;
  if (q) {
    const pattern = new RegExp(escapeRegex(q), 'i');
    filter.$or = [{ username: pattern }, { recordType: pattern }, { recordId: pattern }];
  }
  return paginate(AuditLog, filter, { page, limit }, { sort: { createdAt: -1, _id: -1 } });
}
