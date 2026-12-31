import { Router } from 'express';
import { PERMISSIONS } from '../config/roles.js';
import * as lab from '../controllers/labController.js';
import { requirePermission } from '../middleware/auth.js';

export function labRoutes() {
  const router = Router();
  const manageTests = requirePermission(PERMISSIONS.MANAGE_LAB_TESTS);
  const viewResults = requirePermission(PERMISSIONS.VIEW_LAB_RESULTS);
  const enterResults = requirePermission(PERMISSIONS.ENTER_LAB_RESULTS);

  router.get('/lab/tests', requirePermission(PERMISSIONS.VIEW_LAB_TESTS), lab.getLabTests);
  router.post('/lab/tests', manageTests, lab.postLabTest);
  router.patch('/lab/tests/:id', manageTests, lab.patchLabTest);

  router.get('/lab/requests', requirePermission(PERMISSIONS.VIEW_LAB_REQUESTS), lab.getLabRequests);
  router.post('/lab/requests', requirePermission(PERMISSIONS.REQUEST_LAB_TESTS), lab.postLabRequests);
  router.post('/lab/requests/:id/collect', requirePermission(PERMISSIONS.COLLECT_SAMPLES), lab.postCollect);
  router.post('/lab/requests/:id/result', enterResults, lab.postResult);
  router.post('/lab/requests/:id/correction', enterResults, lab.postCorrection);
  router.post(
    '/lab/requests/:id/cancel',
    requirePermission(PERMISSIONS.REQUEST_LAB_TESTS, PERMISSIONS.ENTER_LAB_RESULTS),
    lab.postCancel,
  );

  router.get('/lab/results', viewResults, lab.getPatientResults);
  router.get('/lab/reports/:orderId', viewResults, lab.getReport);
  return router;
}
