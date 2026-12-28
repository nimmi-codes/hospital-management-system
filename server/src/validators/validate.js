import { HttpError } from '../utils/errors.js';

export function validate(schema, data) {
  const result = schema.safeParse(data ?? {});
  if (result.success) return result.data;

  const fields = {};
  for (const issue of result.error.issues) {
    const key = issue.path.join('.') || 'form';
    fields[key] ??= issue.message;
  }
  throw new HttpError(400, Object.values(fields)[0], { code: 'VALIDATION', fields });
}
