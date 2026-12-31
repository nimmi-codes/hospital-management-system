import { Router } from 'express';
import { PERMISSIONS } from '../config/roles.js';
import * as pharmacy from '../controllers/pharmacyController.js';
import { requirePermission } from '../middleware/auth.js';

// Medicines themselves are in medicalRoutes.js.
export function pharmacyRoutes() {
  const router = Router();
  const manageStock = requirePermission(PERMISSIONS.MANAGE_STOCK);
  const process = requirePermission(PERMISSIONS.PROCESS_PRESCRIPTIONS);

  router.get('/stock/batches', manageStock, pharmacy.getBatches);
  router.post('/stock/batches', manageStock, pharmacy.postBatch);
  router.post('/stock/batches/:id/adjust', manageStock, pharmacy.postAdjustment);
  router.get('/stock/low', manageStock, pharmacy.getLowStock);
  router.get('/stock/movements', manageStock, pharmacy.getMovements);

  router.get('/prescriptions', process, pharmacy.getPrescriptions);
  router.get('/prescriptions/:id', process, pharmacy.getOnePrescription);
  router.post('/prescriptions/:id/dispense', process, pharmacy.postDispense);
  return router;
}
