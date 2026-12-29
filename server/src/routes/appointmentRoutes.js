import { Router } from 'express';
import { PERMISSIONS } from '../config/roles.js';
import * as appointments from '../controllers/appointmentController.js';
import { requirePermission } from '../middleware/auth.js';

// The service limits users with only OWN_APPOINTMENTS to their own records.
export function appointmentRoutes() {
  const router = Router();
  const { VIEW_APPOINTMENTS, MANAGE_APPOINTMENTS, OWN_APPOINTMENTS, ADMIT_PATIENTS } = PERMISSIONS;
  const view = requirePermission(VIEW_APPOINTMENTS, OWN_APPOINTMENTS);
  const manage = requirePermission(MANAGE_APPOINTMENTS);

  router.get('/appointments', view, appointments.getPatientAppointments);
  router.get('/appointments/calendar', view, appointments.getCalendar);
  router.get('/appointments/summary', view, appointments.getSummary);
  router.get(
    '/appointments/doctors',
    requirePermission(VIEW_APPOINTMENTS, ADMIT_PATIENTS),
    appointments.getDoctorChoices,
  );
  router.get('/appointments/slots', manage, appointments.getSlots);
  router.post('/appointments', manage, appointments.postAppointment);
  router.patch('/appointments/:id/reschedule', manage, appointments.patchReschedule);
  router.patch(
    '/appointments/:id/status',
    requirePermission(MANAGE_APPOINTMENTS, OWN_APPOINTMENTS),
    appointments.patchStatus,
  );
  return router;
}
