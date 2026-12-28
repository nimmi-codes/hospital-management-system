import { Router } from 'express';
import { PERMISSIONS } from '../config/roles.js';
import * as attendance from '../controllers/attendanceController.js';
import * as departments from '../controllers/departmentController.js';
import * as doctors from '../controllers/doctorController.js';
import * as employees from '../controllers/employeeController.js';
import * as leave from '../controllers/leaveController.js';
import { requirePermission } from '../middleware/auth.js';

// Records are deactivated or corrected, never deleted, so there is no DELETE.
export function staffRoutes() {
  const router = Router();
  const manage = requirePermission(PERMISSIONS.MANAGE_STAFF);

  router.get('/departments', manage, departments.getDepartments);
  router.post('/departments', manage, departments.postDepartment);
  router.patch('/departments/:id', manage, departments.patchDepartment);

  router.get('/employees', manage, employees.getEmployees);
  router.post('/employees', manage, employees.postEmployee);
  router.patch('/employees/:id', manage, employees.patchEmployee);

  router.get('/doctors', manage, doctors.getDoctors);
  router.post('/doctors', manage, doctors.postDoctor);
  router.patch('/doctors/:id', manage, doctors.patchDoctor);
  router.put('/doctors/:id/schedule', manage, doctors.putSchedule);

  router.get('/attendance', manage, attendance.getAttendance);
  router.post('/attendance', manage, attendance.postAttendance);
  router.patch('/attendance/:id', manage, attendance.patchAttendance);

  router.get('/leave', manage, leave.getLeave);
  router.post('/leave', manage, leave.postLeave);
  router.patch('/leave/:id', manage, leave.patchLeave);
  return router;
}
