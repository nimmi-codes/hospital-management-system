import { createMedicine, listMedicines, updateMedicine } from '../services/medicineService.js';
import { createMedicineSchema, idSchema, medicineListSchema, updateMedicineSchema } from '../validators/medicalSchemas.js';
import { validate } from '../validators/validate.js';

export async function getMedicines(req, res) {
  res.json(await listMedicines(req.user, validate(medicineListSchema, req.query)));
}

export async function postMedicine(req, res) {
  const medicine = await createMedicine(req.user, validate(createMedicineSchema, req.body));
  res.status(201).json({ medicine });
}

export async function patchMedicine(req, res) {
  const id = validate(idSchema, req.params.id);
  res.json({ medicine: await updateMedicine(req.user, id, validate(updateMedicineSchema, req.body)) });
}
