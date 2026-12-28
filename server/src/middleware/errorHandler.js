import { HttpError } from '../utils/errors.js';

export function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);

  if (error instanceof HttpError) {
    return res.status(error.status).json({ error: error.message, code: error.code, fields: error.fields });
  }
  if (error.type === 'entity.parse.failed') return res.status(400).json({ error: 'The request is not valid JSON' });
  if (error.type === 'entity.too.large') return res.status(413).json({ error: 'The request is too large' });

  console.error(error);
  res.status(500).json({ error: 'Something went wrong. Please try again.' });
}
