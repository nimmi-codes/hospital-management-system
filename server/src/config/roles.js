export const PERMISSIONS = {
  MANAGE_USERS: 'users:manage',
  VIEW_AUDIT_LOG: 'audit:view',
  // Departments, employees, doctors and their schedules, attendance and leave.
  MANAGE_STAFF: 'staff:manage',
  VIEW_PATIENTS: 'patients:view',
  // Register and update patients.
  MANAGE_PATIENTS: 'patients:manage',
  UPLOAD_DOCUMENTS: 'documents:upload',
  // Open the files. Documents can contain diagnoses, so not for receptionists.
  VIEW_DOCUMENTS: 'documents:view',
  VIEW_APPOINTMENTS: 'appointments:view',
  // Book, reschedule, cancel and update the status of any appointment.
  MANAGE_APPOINTMENTS: 'appointments:manage',
  // For doctors: see their own appointments and update their status.
  OWN_APPOINTMENTS: 'appointments:own',
};

const P = PERMISSIONS;

// Source of truth for roles; copied into the roles collection at startup.
// Later phases add their permissions here (see docs/RULES.md).
export const ROLES = [
  { key: 'administrator', name: 'Administrator', permissions: Object.values(PERMISSIONS) },
  { key: 'doctor', name: 'Doctor', permissions: [P.VIEW_PATIENTS, P.VIEW_DOCUMENTS, P.OWN_APPOINTMENTS] },
  { key: 'nurse', name: 'Nurse', permissions: [P.VIEW_PATIENTS, P.VIEW_DOCUMENTS, P.VIEW_APPOINTMENTS] },
  {
    key: 'receptionist',
    name: 'Receptionist',
    permissions: [
      P.VIEW_PATIENTS,
      P.MANAGE_PATIENTS,
      P.UPLOAD_DOCUMENTS,
      P.VIEW_APPOINTMENTS,
      P.MANAGE_APPOINTMENTS,
    ],
  },
  { key: 'lab_staff', name: 'Laboratory Staff', permissions: [] },
  { key: 'pharmacist', name: 'Pharmacist', permissions: [] },
  { key: 'accountant', name: 'Accountant', permissions: [] },
];

export const ROLE_KEYS = ROLES.map((role) => role.key);
