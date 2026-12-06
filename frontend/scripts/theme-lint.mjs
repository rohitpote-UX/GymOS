#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const FRONTEND_ROOT = path.resolve(__dirname, '..');
const SRC_DIR = path.join(FRONTEND_ROOT, 'src');

const DO_NOT_TOUCH_PREFIXES = [
  'src/theme/',
  'src/components/ui/',
  'src/components/shell/',
  'src/pages/today/',
  'src/pages/members/',
];

const PATTERNS = [
  { key: 'hex', label: 'Hard-coded [#hex]', regex: /\[#[0-9a-fA-F]{3,8}\]/g, strict: true },
  { key: 'greenFill', label: 'Green fills bg-(emerald|green)-(500|600|700)', regex: /\bbg-(?:emerald|green)-(?:500|600|700)\b/g, strict: 'interactive' },
  { key: 'bluePurpleFill', label: 'Blue/purple/teal fills bg-(blue|sky|indigo|purple|teal)-(500|600|700)', regex: /\bbg-(?:blue|sky|indigo|purple|teal)-(?:500|600|700)\b/g, strict: 'interactive' },
  { key: 'glowShadow', label: 'Coloured glow shadows shadow-<col>-<n>', regex: /\bshadow-(?:red|rose|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink)-(?:100|200|300|400|500|600|700|800|900|950)(?:\/\d+)?\b/g, strict: true },
  { key: 'heavyShadow', label: 'Heavy shadows shadow-(lg|xl|2xl)', regex: /\bshadow-(?:lg|xl|2xl)\b/g, strict: true },
  { key: 'rounded3xl', label: 'rounded-3xl', regex: /\brounded-3xl\b/g, strict: true },
  { key: 'uppercase', label: 'uppercase', regex: /(?<![A-Za-z0-9-])uppercase(?![A-Za-z0-9-])/g, strict: true },
  { key: 'trackingWide', label: 'tracking-wide/wider/widest', regex: /\btracking-(?:wide|wider|widest)\b/g, strict: true },
  { key: 'fontBlack', label: 'font-black', regex: /\bfont-black\b/g, strict: true },
  { key: 'gradient', label: 'bg-gradient-to-*', regex: /\bbg-gradient-to-(?:t|tr|r|br|b|bl|l|tl)\b/g, strict: true },
  { key: 'whiteOnWarm', label: 'text-white on amber/emerald fill', regex: null, strict: true },
  { key: 'fontMono', label: 'font-mono (manual: codes only)', regex: /\bfont-mono\b/g, strict: false },
  { key: 'alerts', label: 'alert()/confirm() (out of scope)', regex: /\b(?:window\.)?(?:alert|confirm)\s*\(/g, strict: false },
  { key: 'tinyText', label: 'text-[8-11px] (out of scope)', regex: /\btext-\[(?:8|9|10|11)px\]/g, strict: false },
];

function collectTsx(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'node_modules' || entry.name === 'dist') continue;
      out.push(...collectTsx(full));
    } else if (entry.name.endsWith('.tsx')) {
      out.push(full);
    }
  }
  return out.sort();
}

function isProtected(relPath) {
  return DO_NOT_TOUCH_PREFIXES.some((prefix) => relPath.startsWith(prefix));
}

function looksInteractiveContext(lines, lineIdx) {
  const start = Math.max(0, lineIdx - 4);
  const windowText = lines.slice(start, lineIdx + 2).join(' ');
  if (/<(?:button|a|Link)\b/.test(windowText) || /\bonClick=/.test(windowText)) {
    const line = lines[lineIdx];
    const hasSolidFill = /\bbg-(?:emerald|green|blue|sky|indigo|purple|teal)-(?:500|600|700)(?!\/)\b/.test(line);
    if (!hasSolidFill) return false;
    const isTinyDotOrBar = /\bw-(?:1|1\.5|2|2\.5|3)\b/.test(line) && /\bh-(?:1|1\.5|2|2\.5|3)\b/.test(line);
    if (!isTinyDotOrBar) return true;
  }
  return false;
}

function analyzeFile(filePath) {
  const rel = path.relative(FRONTEND_ROOT, filePath).replace(/\\/g, '/');
  const content = fs.readFileSync(filePath, 'utf8');
  const lines = content.split(/\r?\n/);

  const counts = Object.fromEntries(PATTERNS.map((p) => [p.key, 0]));
  const matches = [];
  let interactiveColorFills = 0;

  lines.forEach((line, idx) => {
    const lineNo = idx + 1;
    const hitKeys = [];

    for (const p of PATTERNS) {
      if (p.key === 'whiteOnWarm') {
        const hasWhite = /(?<!dark:)\btext-white\b/.test(line);
        const hasWarmFill = /\bbg-(?:amber|yellow|emerald|green|lime)-(?:400|500|600|700)(?!\/)\b/.test(line);
        if (hasWhite && hasWarmFill) {
          counts[p.key] += 1;
          hitKeys.push(p.key);
        }
        continue;
      }

      p.regex.lastIndex = 0;
      const found = line.match(p.regex);
      if (found && found.length > 0) {
        counts[p.key] += found.length;
        hitKeys.push(`${p.key}(${found.length})`);
        if ((p.key === 'greenFill' || p.key === 'bluePurpleFill') && looksInteractiveContext(lines, idx)) {
          interactiveColorFills += found.length;
        }
      }
    }

    if (hitKeys.length > 0) {
      matches.push({ lineNo, hitKeys, line: line.trim() });
    }
  });

  const actionScore = counts.hex + counts.greenFill + counts.bluePurpleFill + counts.glowShadow +
    counts.heavyShadow + counts.rounded3xl + counts.uppercase + counts.trackingWide +
    counts.fontBlack + counts.gradient + counts.whiteOnWarm;

  return { rel, protected: isProtected(rel), counts, matches, actionScore, interactiveColorFills };
}

const args = process.argv.slice(2);
const strict = args.includes('--strict');
const fileArgIdx = args.indexOf('--file');
const targetFileArg = fileArgIdx !== -1 ? args[fileArgIdx + 1] : null;

const allFiles = collectTsx(SRC_DIR);

if (targetFileArg) {
  const normalizedTarget = targetFileArg.replace(/\\/g, '/').replace(/^frontend\//, '');
  const matched = allFiles.find((f) => {
    const rel = path.relative(FRONTEND_ROOT, f).replace(/\\/g, '/');
    return rel === normalizedTarget || rel.endsWith('/' + normalizedTarget) || rel.endsWith(normalizedTarget);
  });
  if (!matched) {
    console.error(`File not found: ${targetFileArg}`);
    process.exit(1);
  }
  const res = analyzeFile(matched);
  console.log(`File: ${res.rel} (${res.matches.length} matching lines)`);
  for (const m of res.matches) {
    console.log(`  L${m.lineNo} [${m.hitKeys.join(', ')}]: ${m.line}`);
  }
  process.exit(0);
}

const analyzed = allFiles.map(analyzeFile);
const scanTarget = strict ? analyzed.filter((f) => !f.protected) : analyzed;

const totals = Object.fromEntries(PATTERNS.map((p) => [p.key, 0]));
let totalInteractiveColorFills = 0;

for (const file of scanTarget) {
  for (const p of PATTERNS) {
    totals[p.key] += file.counts[p.key];
  }
  totalInteractiveColorFills += file.interactiveColorFills;
}

console.log(strict ? '=== THEME LINT (STRICT SCOPE: editable files) ===' : '=== THEME LINT (ALL src/**/*.tsx) ===');
console.log(`${'Pattern'.padEnd(55)} | Count`);
console.log(`${'-'.repeat(55)}-+------`);
for (const p of PATTERNS) {
  console.log(`${p.label.padEnd(55)} | ${totals[p.key]}`);
}
console.log(`${'Green/blue fills on buttons/links (interactive)'.padEnd(55)} | ${totalInteractiveColorFills}`);

const top10 = [...scanTarget]
  .filter((f) => f.actionScore > 0)
  .sort((a, b) => b.actionScore - a.actionScore)
  .slice(0, 10);

console.log('\nTop 10 files (by style violation count):');
for (const f of top10) {
  console.log(`  ${String(f.actionScore).padStart(4)}  ${f.rel}${f.protected ? ' [protected]' : ''}`);
}

if (strict) {
  const failures = [];
  for (const p of PATTERNS) {
    if (p.strict === true && totals[p.key] > 0) {
      failures.push(`${p.label}: ${totals[p.key]}`);
    }
  }
  if (totalInteractiveColorFills > 0) {
    failures.push(`Green/blue fills on buttons/links: ${totalInteractiveColorFills}`);
  }
  if (failures.length > 0) {
    console.error('\nSTRICT CHECK FAILED:');
    for (const err of failures) console.error(`  - ${err}`);
    process.exit(1);
  }
  console.log('\nSTRICT CHECK PASSED (0 required violations).');
}
