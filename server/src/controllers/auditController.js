import { listAuditLogs } from '../services/auditService.js';
import { auditListSchema } from '../validators/schemas.js';
import { validate } from '../validators/validate.js';

export async function getAuditLogs(req, res) {
  res.json(await listAuditLogs(validate(auditListSchema, req.query)));
}
