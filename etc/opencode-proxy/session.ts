import { readFile, writeFile } from 'node:fs/promises';
import { parseEnv } from 'node:util';

const directory = process.env.RUNTIME_DIRECTORY;
if (!directory) throw new Error('Missing runtime directory.');
const server = 'http://127.0.0.1:4096';
const { OPENCODE_SERVER_PASSWORD: password } = parseEnv(await readFile('/etc/opencode-proxy/server.env', 'utf8'));
if (!password) throw new Error('Missing OpenCode password.');
const signal = AbortSignal.timeout(5000);

function authorization(secret: string) {
  return `Basic ${Buffer.from(`opencode:${secret}`).toString('base64')}`;
}

async function createPairingPath(password: string) {
  const response = await fetch(`${server}/api/pair`, {
    method: 'POST',
    headers: { authorization: authorization(password) },
    redirect: 'error',
    signal,
  });
  if (!response.ok) throw new Error('Pairing failed.');
  const data = await response.json();
  if (!data || typeof data !== 'object' || !('code' in data) || typeof data.code !== 'string' || !data.code) {
    throw new Error('Missing pairing code.');
  }
  return `/auth/connect/${encodeURIComponent(data.code)}`;
}

const path = await createPairingPath(password);
const response = await fetch(`${server}${path}`, {
  headers: { accept: 'application/json' },
  redirect: 'error',
  signal,
});
if (!response.ok) throw new Error('Session creation failed.');
const data = await response.json();
if (!data || typeof data !== 'object' || !('token' in data) || typeof data.token !== 'string' || !data.token) {
  throw new Error('Missing session token.');
}
await writeFile(`${directory}/authorization`, `header_up Authorization "${authorization(data.token)}"\n`, {
  mode: 0o600,
});
