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
};

// Source of truth for roles; copied into the roles collection at startup.
// Later phases add their permissions here (see docs/RULES.md).
export const ROLES = [
  { key: 'administrator', name: 'Administrator', permissions: Object.values(PERMISSIONS) },
  { key: 'doctor', name: 'Doctor', permissions: [PERMISSIONS.VIEW_PATIENTS, PERMISSIONS.VIEW_DOCUMENTS] },
  { key: 'nurse', name: 'Nurse', permissions: [PERMISSIONS.VIEW_PATIENTS, PERMISSIONS.VIEW_DOCUMENTS] },
  {
    key: 'receptionist',
    name: 'Receptionist',
    permissions: [PERMISSIONS.VIEW_PATIENTS, PERMISSIONS.MANAGE_PATIENTS, PERMISSIONS.UPLOAD_DOCUMENTS],
  },
  { key: 'lab_staff', name: 'Laboratory Staff', permissions: [] },
  { key: 'pharmacist', name: 'Pharmacist', permissions: [] },
  { key: 'accountant', name: 'Accountant', permissions: [] },
];

export const ROLE_KEYS = ROLES.map((role) => role.key);
