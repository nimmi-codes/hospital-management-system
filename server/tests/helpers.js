import mongoose from 'mongoose';
import request from 'supertest';
import { inject } from 'vitest';
import { createApp } from '../src/app.js';
import { connectDatabase } from '../src/db.js';
import { createUser } from '../src/services/userService.js';

export const PASSWORD = 'Passw0rd!23';

// Swaps the database name in the connection string, keeping hosts and options.
const withDatabase = (uri, name) => uri.replace(/^(mongodb(?:\+srv)?:\/\/[^/?]+)\/?[^?]*/, `$1/${name}`);

export async function startTestApp(name, options = {}) {
  const dbName = `hms_test_${name}`;
  const mongoClient = await connectDatabase(withDatabase(inject('mongoUri'), dbName));
  // The tests delete data, so never continue on any other database.
  if (mongoose.connection.name !== dbName || mongoClient.db().databaseName !== dbName) {
    throw new Error(`Refusing to run tests: not connected to ${dbName}`);
  }
  return createApp({ mongoClient, sessionSecret: 'x'.repeat(40), loginRateLimit: 1000, ...options });
}

export async function resetData() {
  const collections = await mongoose.connection.db.collections();
  await Promise.all(collections.filter((c) => c.collectionName !== 'roles').map((c) => c.deleteMany({})));
}

// Removes the whole test database: Atlas limits the number of collections.
export async function stopTestApp() {
  const { db, name } = mongoose.connection;
  if (!db) return; // never connected
  if (!name.startsWith('hms_test_')) throw new Error(`Refusing to drop ${name}`);
  await db.dropDatabase();
  await mongoose.disconnect();
}

export const makeUser = (username, role = 'nurse', extra = {}) =>
  createUser(null, { username, fullName: `Test ${username}`, role, password: PASSWORD }, {
    mustChangePassword: false,
    ...extra,
  });

// A browser-like client: keeps cookies and sends the CSRF token.
export async function client(app) {
  const agent = request.agent(app);
  let token = (await agent.get('/api/auth/csrf')).body.csrfToken;
  const send = (method) => (url, body) => agent[method](url).set('X-CSRF-Token', token).send(body);

  return {
    agent,
    get: (url) => agent.get(url),
    post: send('post'),
    patch: send('patch'),
    put: send('put'),
    delete: send('delete'),
    upload: (url, fileName, content, type = 'application/octet-stream') =>
      agent
        .post(url)
        .set('X-CSRF-Token', token)
        .set('Content-Type', type)
        .set('X-File-Name', encodeURIComponent(fileName))
        .send(content),
    async login(username, password = PASSWORD) {
      const res = await send('post')('/api/auth/login', { username, password });
      if (res.body.csrfToken) token = res.body.csrfToken;
      return res;
    },
  };
}

export async function signedIn(app, username, password = PASSWORD) {
  const c = await client(app);
  const res = await c.login(username, password);
  if (res.status !== 200) throw new Error(`Login failed: ${res.status} ${res.body.error}`);
  return c;
}
