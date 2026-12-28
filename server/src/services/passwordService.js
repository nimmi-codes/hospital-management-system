import bcrypt from 'bcrypt';
import { BCRYPT_ROUNDS } from '../config/security.js';

export const hashPassword = (password) => bcrypt.hash(password, BCRYPT_ROUNDS);
export const verifyPassword = (password, hash) => bcrypt.compare(password, hash);
