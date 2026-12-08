// Builds a fresh demo database for the end-to-end tests in e2e/.tmp/e2e.sqlite and gives
// every seeded login a random password (saved to e2e/.tmp/secret.json, git-ignored).
// Safety: it checks Laravel really points at that file before resetting anything,
// so a cached config can never wipe the developer's database.
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync, existsSync, rmSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const tmp = join(here, '.tmp');
const db = resolve(tmp, 'e2e.sqlite');
const backend = resolve(here, '../../backend');

mkdirSync(tmp, { recursive: true });
if (existsSync(db)) rmSync(db);
writeFileSync(db, '');

export const e2eEnv = {
  ...process.env,
  APP_ENV: 'local',
  APP_DEBUG: 'false',
  DB_CONNECTION: 'sqlite',
  DB_DATABASE: db,
  CACHE_STORE: 'array',
  QUEUE_CONNECTION: 'sync',
  PAYMENTS_FAKE: 'true',
  TRUSTED_PROXIES: '',
};

const artisan = (args, extraEnv = {}) =>
  execFileSync('php', ['artisan', ...args], { cwd: backend, env: { ...e2eEnv, ...extraEnv }, encoding: 'utf8' });

const actual = artisan(['tinker', '--execute=echo config("database.connections.sqlite.database");']).trim();
if (resolve(actual) !== db) {
  console.error(`Refusing: Laravel points at "${actual}", not the e2e database. Run "php artisan config:clear" in backend/.`);
  process.exit(1);
}

artisan(['migrate:fresh', '--seed', '--force']);

const password = randomBytes(12).toString('base64url');
artisan(
  ['tinker', `--execute=App\\Models\\User::query()->update(['password' => Illuminate\\Support\\Facades\\Hash::make(getenv('E2E_PASSWORD'))]);`],
  { E2E_PASSWORD: password },
);
// tinker reads E2E_PASSWORD from the environment, so the value never appears in a command line.
writeFileSync(join(tmp, 'secret.json'), JSON.stringify({ password }));
console.log('e2e database ready');
