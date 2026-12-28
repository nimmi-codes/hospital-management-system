import { createApp } from './app.js';
import { assertServerConfig, config } from './config/env.js';
import { connectDatabase } from './db.js';

try {
  assertServerConfig();
  const mongoClient = await connectDatabase(config.mongoUri);
  createApp({ mongoClient }).listen(config.port, (error) => {
    if (error) throw error;
    console.log(`HMS server listening on http://localhost:${config.port}`);
  });
} catch (error) {
  console.error(`Could not start the server: ${error.message}`);
  process.exit(1);
}
