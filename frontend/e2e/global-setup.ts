// Runs once before the journeys: fresh demo database with random passwords.
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';

export default function globalSetup() {
  execFileSync('node', [resolve(import.meta.dirname, 'prepare-db.mjs')], { stdio: 'inherit' });
}
