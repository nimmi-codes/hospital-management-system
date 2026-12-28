import mongoose from 'mongoose';
import { AuditLog } from './models/AuditLog.js';
import { LoginAttempt } from './models/LoginAttempt.js';
import { Role } from './models/Role.js';
import { User } from './models/User.js';
import { syncRoles } from './services/roleService.js';

export async function connectDatabase(uri) {
  await mongoose.connect(uri);
  // Collections and indexes must exist before transactions use them.
  await Promise.all([AuditLog, LoginAttempt, Role, User].map((model) => model.init()));
  await syncRoles();
  return mongoose.connection.getClient();
}
