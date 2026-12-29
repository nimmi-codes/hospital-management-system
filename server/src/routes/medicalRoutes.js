import { Router } from 'express';
import { PERMISSIONS } from '../config/roles.js';
import * as admissions from '../controllers/admissionController.js';
import * as medicines from '../controllers/medicineController.js';
import * as records from '../controllers/recordController.js';
import { requirePermission } from '../middleware/auth.js';

// Medical records are the only routes that return a diagnosis.
export function medicalRoutes() {
  const router = Router();
  const viewRecords = requirePermission(PERMISSIONS.VIEW_RECORDS);
  const writeRecords = requirePermission(PERMISSIONS.WRITE_RECORDS);
  const manageMedicines = requirePermission(PERMISSIONS.MANAGE_MEDICINES);

  router.get('/medical-records', viewRecords, records.getRecords);
  router.get('/medical-records/visits', writeRecords, records.getVisits);
  router.get('/medical-records/:id', viewRecords, records.getOneRecord);
  router.post('/medical-records', writeRecords, records.postRecord);
  router.put('/medical-records/:id', writeRecords, records.putRecord);

  router.get('/medicines', requirePermission(PERMISSIONS.VIEW_MEDICINES), medicines.getMedicines);
  router.post('/medicines', manageMedicines, medicines.postMedicine);
  router.patch('/medicines/:id', manageMedicines, medicines.patchMedicine);

  router.get('/admissions', requirePermission(PERMISSIONS.VIEW_ADMISSIONS), admissions.getAdmissions);
  router.post('/admissions', requirePermission(PERMISSIONS.ADMIT_PATIENTS), admissions.postAdmission);
  router.post(
    '/admissions/:id/discharge',
    requirePermission(PERMISSIONS.DISCHARGE_PATIENTS),
    admissions.postDischarge,
  );
  return router;
}
