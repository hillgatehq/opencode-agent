import { readFile } from 'node:fs/promises';
import { parseEnv } from 'node:util';

export const server = 'http://127.0.0.1:4096';
const { OPENCODE_SERVER_PASSWORD: password } = parseEnv(await readFile('/etc/opencode-proxy/server.env', 'utf8'));
if (!password) throw new Error('Missing OpenCode password.');
const authorization = `Basic ${Buffer.from(`opencode:${password}`).toString('base64')}`;

export async function createPairingPath(signal: AbortSignal) {
  const response = await fetch(`${server}/api/pair`, {
    method: 'POST',
    headers: { authorization },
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

if (import.meta.main) {
  const { TAILSCALE_DNS_NAME: name } = parseEnv(await readFile('/run/opencode-web/tailscale.env', 'utf8'));
  if (!name) throw new Error('Missing Tailscale DNS name.');
  const path = await createPairingPath(AbortSignal.timeout(10_000));
  console.log(`https://${name}:443${path}`);
}
