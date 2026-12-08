// Fails when the built app gets heavier than the budget (gzip sizes, what a phone downloads).
//   node deploy/bundle-budget.mjs frontend/dist
// Cheap Android phones on 4G: keep the first screen small; lazy pages may be bigger.
import { readFileSync, readdirSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { join } from 'node:path';

const BUDGET_KB = {
  firstLoad: 230, // JS + CSS linked from index.html (shell, React, i18n, icons). Was 207 KB on 8 Dec 2026.
  largestChunk: 100, // any single lazy chunk
  total: 720, // every JS + CSS file
};

const dist = process.argv[2] || 'frontend/dist';
const gz = (file) => gzipSync(readFileSync(join(dist, file))).length / 1024;

const html = readFileSync(join(dist, 'index.html'), 'utf8');
const firstFiles = [...html.matchAll(/(?:src|href)="\/(assets\/[^"]+\.(?:js|css))"/g)].map((m) => m[1]);
const firstLoad = firstFiles.reduce((sum, f) => sum + gz(f), 0);

const chunks = readdirSync(join(dist, 'assets'))
  .filter((f) => /\.(js|css)$/.test(f))
  .map((f) => ({ f, kb: gz(join('assets', f)) }))
  .sort((a, b) => b.kb - a.kb);
const total = chunks.reduce((sum, c) => sum + c.kb, 0);

const rows = [
  ['first load', firstLoad, BUDGET_KB.firstLoad],
  [`largest chunk (${chunks[0]?.f})`, chunks[0]?.kb ?? 0, BUDGET_KB.largestChunk],
  ['all JS + CSS', total, BUDGET_KB.total],
];
let over = false;
for (const [name, kb, max] of rows) {
  const ok = kb <= max;
  over ||= !ok;
  console.log(`${ok ? 'ok  ' : 'OVER'} ${name}: ${kb.toFixed(1)} KB gzip (budget ${max} KB)`);
}
if (over) {
  console.error('Bundle budget exceeded. Lazy-load the new code or raise the budget on purpose in deploy/bundle-budget.mjs.');
  process.exit(1);
}
