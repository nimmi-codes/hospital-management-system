import dns from 'node:dns/promises';
import { setTimeout as wait } from 'node:timers/promises';
import { config } from '../src/config/env.js';

async function retry(lookup) {
  for (let attempt = 1; ; attempt++) {
    try {
      return await lookup();
    } catch (error) {
      if (attempt === 20) throw error;
      await wait(1500);
    }
  }
}

// Turns a mongodb+srv:// address into the plain form it stands for. The server
// list is then looked up once per run, with retries, instead of by every file.
async function resolveUri(uri) {
  const match = uri.match(/^mongodb\+srv:\/\/(?:([^@/]*)@)?([^/?]+)(?:\/([^?]*))?(?:\?(.*))?$/);
  if (!match) return uri;
  const [, login, host, database = '', options] = match;
  const servers = await retry(() => dns.resolveSrv(`_mongodb._tcp.${host}`));
  const [defaults = []] = await retry(() => dns.resolveTxt(host));
  const query = ['tls=true', defaults.join(''), options].filter(Boolean).join('&');
  const hosts = servers.map(({ name, port }) => `${name}:${port}`).join(',');
  return `mongodb://${login ? `${login}@` : ''}${hosts}/${database}?${query}`;
}

// Tests run on the Atlas cluster from .env, each file in its own hms_test_* database.
export default async function setup({ provide }) {
  if (!config.mongoUri) throw new Error('Set MONGODB_URI in .env before running the tests');
  provide('mongoUri', await resolveUri(config.mongoUri));
}
