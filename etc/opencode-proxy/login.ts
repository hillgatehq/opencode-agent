import { createServer } from 'node:http';
import { rm } from 'node:fs/promises';
import { createPairingPath, server } from './pair.ts';

const socket = '/run/opencode-login/http.sock';

async function login(): Promise<string> {
  const signal = AbortSignal.timeout(5000);
  const path = await createPairingPath(signal);
  const connect = await fetch(`${server}${path}`, {
    headers: { accept: 'text/html' },
    redirect: 'manual',
    signal,
  });
  const location = connect.headers.get('location');
  if (connect.status !== 302 || !location?.startsWith('/#')) {
    throw new Error('Unexpected pairing redirect.');
  }
  return location;
}

await rm(socket, { force: true });
createServer(async (request, response) => {
  response.setHeader('Cache-Control', 'no-store');
  response.setHeader('Referrer-Policy', 'no-referrer');
  if (request.method !== 'GET' || request.url !== '/login') {
    return response.writeHead(404).end();
  }
  try {
    response.writeHead(303, { Location: await login() }).end();
  } catch {
    response.writeHead(503).end('Login unavailable.');
  }
}).listen(socket);
