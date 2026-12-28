import express from 'express';
import { HttpError } from '../utils/errors.js';

export const MAX_FILE_BYTES = 5 * 1024 * 1024;

const readBody = express.raw({ type: () => true, limit: MAX_FILE_BYTES, inflate: false });

// Reads a file sent as the plain request body into req.body. Reading stops as
// soon as the limit is passed. Use it after the permission check.
export function fileUpload(req, res, next) {
  readBody(req, res, (error) => {
    if (error?.type === 'entity.too.large') return next(new HttpError(413, 'The file is larger than 5 MB'));
    if (error) return next(error);
    if (!Buffer.isBuffer(req.body) || req.body.length === 0) return next(new HttpError(400, 'Choose a file to upload'));
    next();
  });
}
