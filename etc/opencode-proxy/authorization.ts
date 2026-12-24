import { readFile, writeFile } from 'node:fs/promises';
import { parseEnv } from 'node:util';

const directory = process.env.RUNTIME_DIRECTORY;
if (!directory) throw new Error('Missing runtime directory.');
const { OPENCODE_SERVER_PASSWORD: password } = parseEnv(await readFile('/etc/opencode-proxy/server.env', 'utf8'));
if (!password) throw new Error('Missing OpenCode password.');

const credentials = Buffer.from(`opencode:${password}`).toString('base64');
await writeFile(`${directory}/authorization`, `header_up Authorization "Basic ${credentials}"\n`, { mode: 0o600 });
