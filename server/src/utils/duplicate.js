import { HttpError } from './errors.js';

// Runs `work` and turns a unique-index violation into a clear 409 error.
// `messages` maps the indexed field to [form field, message].
export async function rejectDuplicates(messages, work) {
  try {
    return await work();
  } catch (error) {
    const found = error.code === 11000 && messages[Object.keys(error.keyPattern ?? {})[0]];
    if (!found) throw error;
    const [field, message] = found;
    throw new HttpError(409, message, { code: 'VALIDATION', fields: { [field]: message } });
  }
}
