import { Router } from 'express';
import { PERMISSIONS } from '../config/roles.js';
import * as patients from '../controllers/patientController.js';
import { requirePermission } from '../middleware/auth.js';
import { fileUpload } from '../middleware/fileUpload.js';

// Patients and their documents are never deleted, so there is no DELETE.
export function patientRoutes() {
  const router = Router();
  const view = requirePermission(PERMISSIONS.VIEW_PATIENTS);
  const manage = requirePermission(PERMISSIONS.MANAGE_PATIENTS);

  router.get('/patients', view, patients.getPatients);
  router.post('/patients', manage, patients.postPatient);
  router.get('/patients/:id', view, patients.getOnePatient);
  router.patch('/patients/:id', manage, patients.patchPatient);

  router.get('/patients/:id/documents', view, patients.getDocuments);
  router.post(
    '/patients/:id/documents',
    requirePermission(PERMISSIONS.UPLOAD_DOCUMENTS),
    fileUpload,
    patients.postDocument,
  );
  router.get(
    '/patients/:id/documents/:documentId',
    requirePermission(PERMISSIONS.VIEW_DOCUMENTS),
    patients.downloadDocument,
  );
  return router;
}
