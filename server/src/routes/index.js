import { Router } from 'express';
import { PERMISSIONS } from '../config/roles.js';
import { getAuditLogs } from '../controllers/auditController.js';
import * as users from '../controllers/userController.js';
import { requirePermission } from '../middleware/auth.js';
import { HttpError } from '../utils/errors.js';
import { appointmentRoutes } from './appointmentRoutes.js';
import { authRoutes } from './authRoutes.js';
import { labRoutes } from './labRoutes.js';
import { medicalRoutes } from './medicalRoutes.js';
import { patientRoutes } from './patientRoutes.js';
import { pharmacyRoutes } from './pharmacyRoutes.js';
import { staffRoutes } from './staffRoutes.js';

export function apiRoutes(options) {
  const router = Router();
  const manageUsers = requirePermission(PERMISSIONS.MANAGE_USERS);

  router.use('/auth', authRoutes(options));
  router.get('/roles', manageUsers, users.getRoles);
  router.get('/users', manageUsers, users.getUsers);
  router.post('/users', manageUsers, users.postUser);
  router.patch('/users/:id', manageUsers, users.patchUser);
  router.post('/users/:id/reset-password', manageUsers, users.postResetPassword);
  router.get('/audit-logs', requirePermission(PERMISSIONS.VIEW_AUDIT_LOG), getAuditLogs);

  router.use(staffRoutes());
  router.use(patientRoutes());
  router.use(appointmentRoutes());
  router.use(medicalRoutes());
  router.use(labRoutes());
  router.use(pharmacyRoutes());

  router.use(() => {
    throw new HttpError(404, 'Not found');
  });
  return router;
}
