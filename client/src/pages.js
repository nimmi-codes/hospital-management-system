import Attendance from './pages/Attendance.jsx';
import AuditLog from './pages/AuditLog.jsx';
import ChangePassword from './pages/ChangePassword.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Departments from './pages/Departments.jsx';
import Doctors from './pages/Doctors.jsx';
import Employees from './pages/Employees.jsx';
import Leave from './pages/Leave.jsx';
import PatientProfile from './pages/PatientProfile.jsx';
import Patients from './pages/Patients.jsx';
import Users from './pages/Users.jsx';

// The sidebar and the routes are both built from this list. This only controls
// what is shown; the server checks every permission itself.
export const PAGES = [
  { path: '/', label: 'Dashboard', component: Dashboard },
  { path: '/patients', label: 'Patients', component: Patients, permission: 'patients:view' },
  // Opened from the patient list, so it has no sidebar link.
  { path: '/patients/:id', component: PatientProfile, permission: 'patients:view' },
  { path: '/departments', label: 'Departments', component: Departments, permission: 'staff:manage' },
  { path: '/employees', label: 'Employees', component: Employees, permission: 'staff:manage' },
  { path: '/doctors', label: 'Doctors', component: Doctors, permission: 'staff:manage' },
  { path: '/attendance', label: 'Attendance', component: Attendance, permission: 'staff:manage' },
  { path: '/leave', label: 'Leave', component: Leave, permission: 'staff:manage' },
  { path: '/users', label: 'Users', component: Users, permission: 'users:manage' },
  { path: '/audit-log', label: 'Audit Log', component: AuditLog, permission: 'audit:view' },
  { path: '/change-password', label: 'Change password', component: ChangePassword },
];
