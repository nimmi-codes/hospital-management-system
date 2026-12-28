export const PERMISSIONS = {
  MANAGE_USERS: 'users:manage',
  VIEW_AUDIT_LOG: 'audit:view',
  // Departments, employees, doctors and their schedules, attendance and leave.
  MANAGE_STAFF: 'staff:manage',
};

// Source of truth for roles; copied into the roles collection at startup.
// Later phases add their permissions here (see docs/RULES.md).
export const ROLES = [
  { key: 'administrator', name: 'Administrator', permissions: Object.values(PERMISSIONS) },
  { key: 'doctor', name: 'Doctor', permissions: [] },
  { key: 'nurse', name: 'Nurse', permissions: [] },
  { key: 'receptionist', name: 'Receptionist', permissions: [] },
  { key: 'lab_staff', name: 'Laboratory Staff', permissions: [] },
  { key: 'pharmacist', name: 'Pharmacist', permissions: [] },
  { key: 'accountant', name: 'Accountant', permissions: [] },
];

export const ROLE_KEYS = ROLES.map((role) => role.key);
