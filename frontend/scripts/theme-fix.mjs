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

function isProtected(rel) {
  return DO_NOT_TOUCH_PREFIXES.some((p) => rel.startsWith(p));
}

function transformClassSegment(seg, stats, contextText) {
  let next = seg;

  // 1. Delete coloured glow shadows
  const glowRe = /\b(?:(?:hover|focus|dark):)?shadow-(?:red|rose|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink)-(?:100|200|300|400|500|600|700|800|900|950)(?:\/\d+)?\b/g;
  next = next.replace(glowRe, () => { stats.glowShadow += 1; return ''; });

  // 2. Heavy shadows & shadow-md -> overlay float or card shadow
  const isOverlay = /\b(?:fixed|absolute|sticky)\b/.test(contextText) || /\bz-(?:\d+|\[[^\]]+\])\b/.test(contextText);
  const floatShadow = 'shadow-[var(--ak-shadow-float)]';
  const cardShadow = 'shadow-[var(--ak-shadow-card)]';

  next = next.replace(/\bshadow-(?:lg|xl|2xl)\b/g, () => {
    stats.heavyShadow += 1;
    return isOverlay ? floatShadow : cardShadow;
  });
  next = next.replace(/\bshadow-md\b/g, () => {
    stats.shadowMd += 1;
    return cardShadow;
  });

  // 3. rounded-3xl -> rounded-[1.25rem]
  next = next.replace(/\brounded-3xl\b/g, () => {
    stats.rounded3xl += 1;
    return 'rounded-[1.25rem]';
  });

  // 4. Delete uppercase and tracking-wide/wider/widest
  next = next.replace(/\buppercase\b/g, () => { stats.uppercase += 1; return ''; });
  next = next.replace(/\btracking-(?:wide|wider|widest)\b/g, () => { stats.trackingWide += 1; return ''; });

  // 5. font-black -> font-extrabold
  next = next.replace(/\bfont-black\b/g, () => { stats.fontBlack += 1; return 'font-extrabold'; });

  // 6. Gradients -> plain from- colour as bg-
  if (/\bbg-gradient-to-(?:t|tr|r|br|b|bl|l|tl)\b/.test(next)) {
    next = next.replace(/\bbg-gradient-to-(?:t|tr|r|br|b|bl|l|tl)\b/g, () => {
      stats.gradient += 1;
      return '';
    });
    next = next.replace(/\b(dark:)?from-([^\s"'`{}]+)/g, (_, darkPrefix, color) => `${darkPrefix || ''}bg-${color}`);
    next = next.replace(/\b(?:dark:)?(?:via|to)-[^\s"'`{}]+/g, '');
  }

  // Tidy whitespace only within modified segments without breaking newlines
  if (next !== seg) {
    next = next
      .split('\n')
      .map((ln) => ln.replace(/ {2,}/g, ' '))
      .join('\n')
      .replace(/^ +/g, (m) => (seg.startsWith(' ') ? ' ' : '') && '')
      .trim();
    if (/^\s/.test(seg) && next !== '' && !/^\s/.test(next)) next = ' ' + next;
    if (/\s$/.test(seg) && next !== '' && !/\s$/.test(next)) next = next + ' ';
  }

  return next;
}

/**
 * Process only class string contents inside `className="..."`, `className={'...'}`, or `className={`...`}`.
 */
function fixFileContent(content) {
  const stats = {
    glowShadow: 0,
    heavyShadow: 0,
    shadowMd: 0,
    rounded3xl: 0,
    uppercase: 0,
    trackingWide: 0,
    fontBlack: 0,
    gradient: 0,
  };

  // Pass 1: double-quoted className="..."
  let out = content.replace(/className="([^"]*)"/g, (full, inner) => {
    const next = transformClassSegment(inner, stats, inner);
    return next === inner ? full : `className="${next}"`;
  });

  // Pass 2: template / braced className={...} balanced to the outer closing brace
  let result = '';
  let idx = 0;
  const marker = 'className={';

  while (idx < out.length) {
    const pos = out.indexOf(marker, idx);
    if (pos === -1) {
      result += out.slice(idx);
      break;
    }

    result += out.slice(idx, pos + marker.length);
    let cursor = pos + marker.length;
    let depth = 1;
    let inQuote = null;

    while (cursor < out.length && depth > 0) {
      const ch = out[cursor];
      if (inQuote) {
        if (ch === '\\') { cursor += 2; continue; }
        if (ch === inQuote) inQuote = null;
      } else {
        if (ch === '"' || ch === "'" || ch === '`') inQuote = ch;
        else if (ch === '{') depth += 1;
        else if (ch === '}') depth -= 1;
      }
      cursor += 1;
    }

    const expr = out.slice(pos + marker.length, cursor - 1);
    const fixedExpr = expr.replace(/(`[^`]*`|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')/g, (fullLit) => {
      if (fullLit.startsWith('`')) {
        const innerBacktick = fullLit.slice(1, -1);
        const parts = innerBacktick.split(/(\$\{[^}]*\})/);
        let changed = false;
        const nextParts = parts.map((p) => {
          if (p.startsWith('${')) {
            const nextInterp = p.replace(/(["'])((?:\\.|(?!\1)[\s\S])*?)\1/g, (qFull, q, qBody) => {
              const t = transformClassSegment(qBody, stats, expr);
              if (t !== qBody) changed = true;
              return t === qBody ? qFull : `${q}${t}${q}`;
            });
            return nextInterp;
          }
          const t = transformClassSegment(p, stats, expr);
          if (t !== p) changed = true;
          return t;
        });
        return changed ? `\`${nextParts.join('')}\`` : fullLit;
      }
      const q = fullLit[0];
      const litBody = fullLit.slice(1, -1);
      const t = transformClassSegment(litBody, stats, expr);
      return t === litBody ? fullLit : `${q}${t}${q}`;
    });

    result += fixedExpr + '}';
    idx = cursor;
  }

  return { content: result, stats };
}

const apply = process.argv.includes('--apply');
const files = collectTsx(SRC_DIR);
let changedFiles = 0;
const totalStats = {
  glowShadow: 0, heavyShadow: 0, shadowMd: 0, rounded3xl: 0,
  uppercase: 0, trackingWide: 0, fontBlack: 0, gradient: 0,
};

console.log(apply ? '=== THEME FIX (--apply) ===' : '=== THEME FIX (DRY RUN) ===');

for (const file of files) {
  const rel = path.relative(FRONTEND_ROOT, file).replace(/\\/g, '/');
  if (isProtected(rel)) continue;

  const original = fs.readFileSync(file, 'utf8');
  const { content: next, stats } = fixFileContent(original);
  const editsInFile = Object.values(stats).reduce((a, b) => a + b, 0);

  if (editsInFile > 0) {
    changedFiles += 1;
    for (const k of Object.keys(totalStats)) totalStats[k] += stats[k];
    if (apply && next !== original) {
      fs.writeFileSync(file, next, 'utf8');
    }
    const parts = Object.entries(stats).filter(([, v]) => v > 0).map(([k, v]) => `${k}=${v}`);
    console.log(`  ${rel}: ${parts.join(', ')}`);
  }
}

console.log(`\nFiles matched: ${changedFiles}`);
console.log('Totals:', totalStats);
if (!apply) {
  console.log('Dry run only. Re-run with --apply to write changes.');
}
