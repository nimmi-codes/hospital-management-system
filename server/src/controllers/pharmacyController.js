import { dispensePrescription, getPrescription, listPrescriptions } from '../services/prescriptionService.js';
import { adjustStock, listBatches, listLowStock, listMovements, receiveStock } from '../services/stockService.js';
import {
  adjustSchema,
  batchListSchema,
  dispenseSchema,
  idSchema,
  lowStockSchema,
  movementListSchema,
  prescriptionListSchema,
  receiveSchema,
} from '../validators/pharmacySchemas.js';
import { validate } from '../validators/validate.js';

export async function getBatches(req, res) {
  res.json(await listBatches(validate(batchListSchema, req.query)));
}

export async function postBatch(req, res) {
  const batch = await receiveStock(req.user, validate(receiveSchema, req.body));
  res.status(201).json({ batch });
}

export async function postAdjustment(req, res) {
  const id = validate(idSchema, req.params.id);
  res.json({ batch: await adjustStock(req.user, id, validate(adjustSchema, req.body)) });
}

export async function getLowStock(req, res) {
  res.json(await listLowStock(validate(lowStockSchema, req.query)));
}

export async function getMovements(req, res) {
  res.json(await listMovements(validate(movementListSchema, req.query)));
}

export async function getPrescriptions(req, res) {
  res.json(await listPrescriptions(validate(prescriptionListSchema, req.query)));
}

export async function getOnePrescription(req, res) {
  res.json({ prescription: await getPrescription(validate(idSchema, req.params.id)) });
}

export async function postDispense(req, res) {
  const id = validate(idSchema, req.params.id);
  const prescription = await dispensePrescription(req.user, id, validate(dispenseSchema, req.body));
  res.json({ prescription });
}
