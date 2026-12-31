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
  // Diagnosis, treatment, notes and prescriptions. Never for receptionists.
  VIEW_RECORDS: 'records:view',
  // Write records for own visits and edit own records.
  WRITE_RECORDS: 'records:write',
  WRITE_ANY_RECORD: 'records:write-any',
  VIEW_MEDICINES: 'medicines:view',
  MANAGE_MEDICINES: 'medicines:manage',
  // Batches, stock changes, expiry and low-stock lists.
  MANAGE_STOCK: 'stock:manage',
  // See and dispense prescriptions, without the diagnosis.
  PROCESS_PRESCRIPTIONS: 'prescriptions:process',
  VIEW_ADMISSIONS: 'admissions:view',
  ADMIT_PATIENTS: 'admissions:admit',
  DISCHARGE_PATIENTS: 'admissions:discharge',
  VIEW_LAB_TESTS: 'lab-tests:view',
  MANAGE_LAB_TESTS: 'lab-tests:manage',
  // Requests without their results.
  VIEW_LAB_REQUESTS: 'lab:view',
  // Values, remarks and reports.
  VIEW_LAB_RESULTS: 'lab:results',
  REQUEST_LAB_TESTS: 'lab:request',
  COLLECT_SAMPLES: 'lab:collect',
  // Enter and correct results, and cancel any request.
  ENTER_LAB_RESULTS: 'lab:enter',
};

const P = PERMISSIONS;

// Source of truth for roles; copied into the roles collection at startup.
// Later phases add their permissions here (see docs/RULES.md).
export const ROLES = [
  { key: 'administrator', name: 'Administrator', permissions: Object.values(PERMISSIONS) },
  {
    key: 'doctor',
    name: 'Doctor',
    permissions: [
      P.VIEW_PATIENTS,
      P.VIEW_DOCUMENTS,
      P.OWN_APPOINTMENTS,
      P.VIEW_RECORDS,
      P.WRITE_RECORDS,
      P.VIEW_MEDICINES,
      P.VIEW_ADMISSIONS,
      P.ADMIT_PATIENTS,
      P.DISCHARGE_PATIENTS,
      P.VIEW_LAB_TESTS,
      P.VIEW_LAB_REQUESTS,
      P.VIEW_LAB_RESULTS,
      P.REQUEST_LAB_TESTS,
    ],
  },
  {
    key: 'nurse',
    name: 'Nurse',
    permissions: [
      P.VIEW_PATIENTS,
      P.VIEW_DOCUMENTS,
      P.VIEW_APPOINTMENTS,
      P.VIEW_RECORDS,
      P.VIEW_ADMISSIONS,
      P.VIEW_LAB_REQUESTS,
      P.COLLECT_SAMPLES,
    ],
  },
  {
    key: 'receptionist',
    name: 'Receptionist',
    permissions: [
      P.VIEW_PATIENTS,
      P.MANAGE_PATIENTS,
      P.UPLOAD_DOCUMENTS,
      P.VIEW_APPOINTMENTS,
      P.MANAGE_APPOINTMENTS,
      P.VIEW_ADMISSIONS,
      P.ADMIT_PATIENTS,
    ],
  },
  {
    key: 'lab_staff',
    name: 'Laboratory Staff',
    permissions: [P.VIEW_LAB_REQUESTS, P.VIEW_LAB_RESULTS, P.COLLECT_SAMPLES, P.ENTER_LAB_RESULTS],
  },
  {
    key: 'pharmacist',
    name: 'Pharmacist',
    permissions: [P.VIEW_MEDICINES, P.MANAGE_MEDICINES, P.MANAGE_STOCK, P.PROCESS_PRESCRIPTIONS],
  },
  { key: 'accountant', name: 'Accountant', permissions: [] },
];

export const ROLE_KEYS = ROLES.map((role) => role.key);
