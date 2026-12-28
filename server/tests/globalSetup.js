import { config } from '../src/config/env.js';

// Tests run on the Atlas cluster from .env, each file in its own hms_test_* database.
export default function setup({ provide }) {
  if (!config.mongoUri) throw new Error('Set MONGODB_URI in .env before running the tests');
  provide('mongoUri', config.mongoUri);
}
