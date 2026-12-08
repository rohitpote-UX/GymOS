// Writes .gz (level 9) and .br (quality 11) next to each text asset of the built app,
// so nginx can send the smallest file without compressing on every request.
// Uses Node's own zlib; no dependency. Usage: node deploy/precompress.mjs <dist dir>
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { brotliCompressSync, constants, gzipSync } from 'node:zlib';

const dir = process.argv[2];
if (!dir) {
  console.error('usage: node deploy/precompress.mjs <dist dir>');
  process.exit(1);
}

const TEXT = /\.(js|mjs|css|html|svg|json|webmanifest|txt|xml)$/i;
const MIN_BYTES = 1024;
let files = 0;
let raw = 0;
let gz = 0;
let br = 0;

function walk(path) {
  for (const name of readdirSync(path)) {
    const full = join(path, name);
    const info = statSync(full);
    if (info.isDirectory()) {
      walk(full);
      continue;
    }
    if (!TEXT.test(name) || info.size < MIN_BYTES) continue;
    const body = readFileSync(full);
    const g = gzipSync(body, { level: 9 });
    const b = brotliCompressSync(body, {
      params: {
        [constants.BROTLI_PARAM_QUALITY]: 11,
        [constants.BROTLI_PARAM_SIZE_HINT]: body.length,
      },
    });
    // Only keep a compressed copy when it is actually smaller.
    if (g.length < body.length) writeFileSync(`${full}.gz`, g);
    if (b.length < body.length) writeFileSync(`${full}.br`, b);
    files += 1;
    raw += body.length;
    gz += Math.min(g.length, body.length);
    br += Math.min(b.length, body.length);
  }
}

walk(dir);
const kb = (n) => `${(n / 1024).toFixed(0)} KB`;
console.log(`precompress: ${files} files, ${kb(raw)} -> gzip ${kb(gz)}, brotli ${kb(br)}`);
