import AuditLog from './pages/AuditLog.jsx';
import ChangePassword from './pages/ChangePassword.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Users from './pages/Users.jsx';

// The sidebar and the routes are both built from this list. This only controls
// what is shown; the server checks every permission itself.
export const PAGES = [
  { path: '/', label: 'Dashboard', component: Dashboard },
  { path: '/users', label: 'Users', component: Users, permission: 'users:manage' },
  { path: '/audit-log', label: 'Audit Log', component: AuditLog, permission: 'audit:view' },
  { path: '/change-password', label: 'Change password', component: ChangePassword },
];
