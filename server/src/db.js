import mongoose from 'mongoose';
import { Attendance } from './models/Attendance.js';
import { AuditLog } from './models/AuditLog.js';
import { Department } from './models/Department.js';
import { Doctor } from './models/Doctor.js';
import { Employee } from './models/Employee.js';
import { Leave } from './models/Leave.js';
import { LoginAttempt } from './models/LoginAttempt.js';
import { Role } from './models/Role.js';
import { User } from './models/User.js';
import { syncRoles } from './services/roleService.js';

export async function connectDatabase(uri) {
  await mongoose.connect(uri);
  // Collections and indexes must exist before transactions use them.
  const models = [Attendance, AuditLog, Department, Doctor, Employee, Leave, LoginAttempt, Role, User];
  await Promise.all(models.map((model) => model.init()));
  await syncRoles();
  return mongoose.connection.getClient();
}
