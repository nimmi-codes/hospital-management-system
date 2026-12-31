import mongoose from 'mongoose';
import { Admission } from './models/Admission.js';
import { Appointment } from './models/Appointment.js';
import { Attendance } from './models/Attendance.js';
import { AuditLog } from './models/AuditLog.js';
import { Counter } from './models/Counter.js';
import { Department } from './models/Department.js';
import { Doctor } from './models/Doctor.js';
import { Employee } from './models/Employee.js';
import { LabRequest } from './models/LabRequest.js';
import { LabTest } from './models/LabTest.js';
import { Leave } from './models/Leave.js';
import { LoginAttempt } from './models/LoginAttempt.js';
import { MedicalRecord } from './models/MedicalRecord.js';
import { MedicalRecordVersion } from './models/MedicalRecordVersion.js';
import { Medicine } from './models/Medicine.js';
import { Patient } from './models/Patient.js';
import { PatientDocument } from './models/PatientDocument.js';
import { Prescription } from './models/Prescription.js';
import { Role } from './models/Role.js';
import { StockBatch } from './models/StockBatch.js';
import { StockMovement } from './models/StockMovement.js';
import { User } from './models/User.js';
import { syncRoles } from './services/roleService.js';

export async function connectDatabase(uri) {
  await mongoose.connect(uri);
  // Collections and indexes must exist before transactions use them.
  const models = [
    Admission,
    Appointment,
    Attendance,
    AuditLog,
    Counter,
    Department,
    Doctor,
    Employee,
    LabRequest,
    LabTest,
    Leave,
    LoginAttempt,
    MedicalRecord,
    MedicalRecordVersion,
    Medicine,
    Patient,
    PatientDocument,
    Prescription,
    Role,
    StockBatch,
    StockMovement,
    User,
  ];
  await Promise.all(models.map((model) => model.init()));
  await syncRoles();
  return mongoose.connection.getClient();
}
