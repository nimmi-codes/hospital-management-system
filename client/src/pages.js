import Admissions from './pages/Admissions.jsx';
import Appointments from './pages/Appointments.jsx';
import Attendance from './pages/Attendance.jsx';
import AuditLog from './pages/AuditLog.jsx';
import ChangePassword from './pages/ChangePassword.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Departments from './pages/Departments.jsx';
import Doctors from './pages/Doctors.jsx';
import Employees from './pages/Employees.jsx';
import LabReport from './pages/LabReport.jsx';
import LabTests from './pages/LabTests.jsx';
import Laboratory from './pages/Laboratory.jsx';
import Leave from './pages/Leave.jsx';
import MedicalReport from './pages/MedicalReport.jsx';
import Medicines from './pages/Medicines.jsx';
import PatientProfile from './pages/PatientProfile.jsx';
import Patients from './pages/Patients.jsx';
import Prescriptions from './pages/Prescriptions.jsx';
import Stock from './pages/Stock.jsx';
import StockAlerts from './pages/StockAlerts.jsx';
import StockHistory from './pages/StockHistory.jsx';
import Users from './pages/Users.jsx';

// The sidebar and the routes are both built from this list. A page needs at least
// one of its permissions, or is open to everyone without any. This only controls
// what is shown; the server checks every permission itself.
export const PAGES = [
  { path: '/', label: 'Dashboard', component: Dashboard },
  { path: '/patients', label: 'Patients', component: Patients, permissions: ['patients:view'] },
  // Opened from the patient list, so it has no sidebar link.
  { path: '/patients/:id', component: PatientProfile, permissions: ['patients:view'] },
  {
    path: '/appointments',
    label: 'Appointments',
    component: Appointments,
    permissions: ['appointments:view', 'appointments:own'],
  },
  { path: '/admissions', label: 'Admissions', component: Admissions, permissions: ['admissions:view'] },
  // Opened from a patient's history.
  { path: '/medical-records/:id', component: MedicalReport, permissions: ['records:view'] },
  { path: '/laboratory', label: 'Laboratory', component: Laboratory, permissions: ['lab:view'] },
  // Opened from the laboratory list or a patient's history.
  { path: '/lab-reports/:orderId', component: LabReport, permissions: ['lab:results'] },
  { path: '/lab-tests', label: 'Lab Tests', component: LabTests, permissions: ['lab-tests:manage'] },
  { path: '/prescriptions', label: 'Prescriptions', component: Prescriptions, permissions: ['prescriptions:process'] },
  { path: '/medicines', label: 'Medicines', component: Medicines, permissions: ['medicines:view'] },
  { path: '/stock', label: 'Stock', component: Stock, permissions: ['stock:manage'] },
  { path: '/stock-alerts', label: 'Stock Alerts', component: StockAlerts, permissions: ['stock:manage'] },
  { path: '/stock-history', label: 'Stock History', component: StockHistory, permissions: ['stock:manage'] },
  { path: '/departments', label: 'Departments', component: Departments, permissions: ['staff:manage'] },
  { path: '/employees', label: 'Employees', component: Employees, permissions: ['staff:manage'] },
  { path: '/doctors', label: 'Doctors', component: Doctors, permissions: ['staff:manage'] },
  { path: '/attendance', label: 'Attendance', component: Attendance, permissions: ['staff:manage'] },
  { path: '/leave', label: 'Leave', component: Leave, permissions: ['staff:manage'] },
  { path: '/users', label: 'Users', component: Users, permissions: ['users:manage'] },
  { path: '/audit-log', label: 'Audit Log', component: AuditLog, permissions: ['audit:view'] },
  { path: '/change-password', label: 'Change password', component: ChangePassword },
];
