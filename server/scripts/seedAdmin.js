import mongoose from 'mongoose';
import { config } from '../src/config/env.js';
import { connectDatabase } from '../src/db.js';
import { seedAdmin } from '../src/services/seedService.js';

try {
  if (!config.mongoUri) throw new Error('MONGODB_URI is not set in .env');
  await connectDatabase(config.mongoUri);
  const created = await seedAdmin(process.env.SEED_ADMIN_USERNAME, process.env.SEED_ADMIN_PASSWORD);
  console.log(created ? 'Administrator created.' : 'An Administrator already exists; nothing changed.');
} catch (error) {
  console.error(`Seed failed: ${error.message}`);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
