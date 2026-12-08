// Checks that every inline <script> in the built index.html has its sha256 hash
// in the Content-Security-Policy of security-headers.conf. Run after `npm run build`:
//   node deploy/csp-check.mjs frontend/dist/index.html deploy/security-headers.conf
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const [htmlPath = 'frontend/dist/index.html', confPath = 'deploy/security-headers.conf'] = process.argv.slice(2);
const html = readFileSync(htmlPath, 'utf8');
const conf = readFileSync(confPath, 'utf8');

const missing = [];
for (const m of html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)) {
  const hash = `'sha256-${createHash('sha256').update(m[1]).digest('base64')}'`;
  if (!conf.includes(hash)) missing.push(hash);
}

if (missing.length) {
  console.error(`CSP: add these to script-src in ${confPath}:\n  ${missing.join('\n  ')}`);
  process.exit(1);
}
console.log('CSP: inline scripts match security-headers.conf');
