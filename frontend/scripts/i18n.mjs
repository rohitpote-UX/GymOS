#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const FRONTEND_ROOT = path.resolve(__dirname, '..');
const SRC_DIR = path.join(FRONTEND_ROOT, 'src');
const LOCALES_DIR = path.join(SRC_DIR, 'locales');
const LOCALES = ['en', 'hi', 'mr'];

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

function writeJson(filePath, data) {
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2) + '\n', 'utf8');
}

function collectFiles(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'locales' || entry.name === 'node_modules' || entry.name === 'dist') continue;
      out.push(...collectFiles(full));
    } else if (/\.(ts|tsx|js|jsx)$/.test(entry.name)) {
      out.push(full);
    }
  }
  return out;
}

function readStringLiteral(src, startIdx) {
  const quote = src[startIdx];
  if (quote !== "'" && quote !== '"' && quote !== '`') return null;
  let i = startIdx + 1;
  let value = '';
  while (i < src.length) {
    const ch = src[i];
    if (ch === '\\') {
      const next = src[i + 1];
      if (next === 'n') value += '\n';
      else if (next === 't') value += '\t';
      else if (next !== undefined) value += next;
      i += 2;
      continue;
    }
    if (quote === '`' && ch === '$' && src[i + 1] === '{') {
      return null;
    }
    if (ch === quote) {
      return { value, endIdx: i + 1 };
    }
    value += ch;
    i += 1;
  }
  return null;
}

function skipWhitespaceAndComments(src, idx) {
  let i = idx;
  while (i < src.length) {
    const ch = src[i];
    if (ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r') {
      i += 1;
    } else if (ch === '/' && src[i + 1] === '/') {
      const nl = src.indexOf('\n', i);
      i = nl === -1 ? src.length : nl + 1;
    } else if (ch === '/' && src[i + 1] === '*') {
      const end = src.indexOf('*/', i + 2);
      i = end === -1 ? src.length : end + 2;
    } else {
      break;
    }
  }
  return i;
}

function isInsideComment(src, pos) {
  const lineStart = src.lastIndexOf('\n', pos - 1) + 1;
  const linePrefix = src.slice(lineStart, pos);
  if (/^\s*\/\//.test(linePrefix)) return true;
  const lastBlockOpen = src.lastIndexOf('/*', pos);
  if (lastBlockOpen !== -1) {
    const lastBlockClose = src.lastIndexOf('*/', pos);
    if (lastBlockClose < lastBlockOpen) return true;
  }
  return false;
}

function extractTranslationCalls() {
  const keys = new Map();
  const files = collectFiles(SRC_DIR);
  const callRegex = /(?<![A-Za-z0-9_$.])t\s*\(\s*(['"`])([a-zA-Z0-9_]+\.[a-zA-Z0-9_.-]+)\1/g;

  for (const file of files) {
    const content = fs.readFileSync(file, 'utf8');
    const rel = path.relative(FRONTEND_ROOT, file).replace(/\\/g, '/');

    let match;
    while ((match = callRegex.exec(content)) !== null) {
      if (isInsideComment(content, match.index)) continue;

      const key = match[2];
      let defaultText;
      let nextPos = skipWhitespaceAndComments(content, match.index + match[0].length);
      if (content[nextPos] === ',') {
        const secondPos = skipWhitespaceAndComments(content, nextPos + 1);
        const secondLit = readStringLiteral(content, secondPos);
        if (secondLit) {
          defaultText = secondLit.value;
        } else if (content[secondPos] === '{') {
          const objSlice = content.slice(secondPos, secondPos + 300);
          const defMatch = objSlice.match(/defaultValue\s*:\s*(['"`])/);
          if (defMatch && defMatch.index !== undefined) {
            const litPos = secondPos + defMatch.index + defMatch[0].length - 1;
            const lit = readStringLiteral(content, litPos);
            if (lit) defaultText = lit.value;
          }
        }
      }

      const entry = keys.get(key) || { defaultText: undefined, files: [] };
      if (!entry.defaultText && defaultText) entry.defaultText = defaultText;
      if (!entry.files.includes(rel)) entry.files.push(rel);
      keys.set(key, entry);
    }
  }

  return keys;
}

function flattenKeys(obj, prefix = '', out = new Set()) {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return out;
  for (const [k, v] of Object.entries(obj)) {
    const full = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      flattenKeys(v, full, out);
    } else {
      out.add(full);
    }
  }
  return out;
}

function getNested(obj, dottedKey) {
  const parts = dottedKey.split('.');
  let cur = obj;
  for (const p of parts) {
    if (!cur || typeof cur !== 'object' || !(p in cur)) return undefined;
    cur = cur[p];
  }
  return cur;
}

function setNested(obj, dottedKey, value, force = false) {
  const parts = dottedKey.split('.');
  let cur = obj;
  for (let i = 0; i < parts.length - 1; i++) {
    const part = parts[i];
    if (!(part in cur)) {
      cur[part] = {};
    } else if (typeof cur[part] !== 'object' || cur[part] === null || Array.isArray(cur[part])) {
      throw new Error(`Conflict: "${parts.slice(0, i + 1).join('.')}" is already a scalar value.`);
    }
    cur = cur[part];
  }
  const leaf = parts[parts.length - 1];
  if (leaf in cur && !force) {
    return false;
  }
  cur[leaf] = value;
  return true;
}

function loadLocaleMap() {
  const map = {};
  for (const l of LOCALES) {
    const file = path.join(LOCALES_DIR, `${l}.json`);
    const data = readJson(file);
    map[l] = { file, data, flat: flattenKeys(data) };
  }
  return map;
}

function cmdCheck() {
  const codeKeys = extractTranslationCalls();
  const locales = loadLocaleMap();

  const missingInLocale = { en: [], hi: [], mr: [] };
  for (const [key] of [...codeKeys.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
    for (const l of LOCALES) {
      if (getNested(locales[l].data, key) === undefined) {
        missingInLocale[l].push(key);
      }
    }
  }

  const missingVsEn = { hi: [], mr: [] };
  for (const key of [...locales.en.flat].sort()) {
    for (const l of ['hi', 'mr']) {
      if (!locales[l].flat.has(key)) {
        missingVsEn[l].push(key);
      }
    }
  }

  let hasErrors = false;
  for (const l of LOCALES) {
    if (missingInLocale[l].length > 0) {
      hasErrors = true;
      console.error(`Missing in ${l}.json (${missingInLocale[l].length}):`);
      for (const k of missingInLocale[l]) console.error(`  - ${k}`);
    }
  }
  for (const l of ['hi', 'mr']) {
    if (missingVsEn[l].length > 0) {
      hasErrors = true;
      console.error(`Missing in ${l}.json compared with en.json (${missingVsEn[l].length}):`);
      for (const k of missingVsEn[l]) console.error(`  - ${k}`);
    }
  }

  if (hasErrors) {
    process.exit(1);
  }

  console.log(`i18n check passed: ${codeKeys.size} keys used in src/, all present in en/hi/mr (${locales.en.flat.size} keys in en.json).`);
}

function cmdMissingDefaults() {
  const codeKeys = extractTranslationCalls();
  const locales = loadLocaleMap();
  const missing = {};

  for (const [key, info] of [...codeKeys.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
    const missAny = LOCALES.some((l) => getNested(locales[l].data, key) === undefined);
    if (missAny) {
      const enExisting = getNested(locales.en.data, key);
      missing[key] = typeof enExisting === 'string' ? enExisting : (info.defaultText ?? '');
    }
  }

  console.log(JSON.stringify(missing, null, 2));
}

function cmdAdd(args) {
  const force = args.includes('--force');
  const positional = args.filter((a) => a !== '--force');
  if (positional.length < 4) {
    console.error('Usage: node scripts/i18n.mjs add <key> "<en>" "<hi>" "<mr>" [--force]');
    process.exit(1);
  }
  const [key, enVal, hiVal, mrVal] = positional;
  const locales = loadLocaleMap();
  const values = { en: enVal, hi: hiVal, mr: mrVal };

  for (const l of LOCALES) {
    const existing = getNested(locales[l].data, key);
    if (existing !== undefined && !force) {
      console.error(`Key "${key}" already exists in ${l}.json. Pass --force to overwrite.`);
      process.exit(1);
    }
  }

  for (const l of LOCALES) {
    setNested(locales[l].data, key, values[l], true);
    writeJson(locales[l].file, locales[l].data);
  }
  console.log(`Added "${key}" to en.json, hi.json, mr.json.`);
}

function cmdAddBatch(args) {
  const force = args.includes('--force');
  const positional = args.filter((a) => a !== '--force');
  if (positional.length < 1) {
    console.error('Usage: node scripts/i18n.mjs add-batch <file.json> [--force]');
    process.exit(1);
  }
  const batchPath = path.resolve(process.cwd(), positional[0]);
  const batch = readJson(batchPath);
  const locales = loadLocaleMap();

  const entries = Object.entries(batch);
  for (const [key, translations] of entries) {
    if (!translations || typeof translations !== 'object') {
      console.error(`Invalid entry for "${key}": expected { en, hi, mr }.`);
      process.exit(1);
    }
    for (const l of LOCALES) {
      if (typeof translations[l] !== 'string') {
        console.error(`Entry "${key}" is missing string translation for "${l}".`);
        process.exit(1);
      }
      const existing = getNested(locales[l].data, key);
      if (existing !== undefined && !force) {
        console.error(`Refusing to overwrite existing key "${key}" in ${l}.json (use --force to overwrite).`);
        process.exit(1);
      }
    }
  }

  for (const [key, translations] of entries) {
    for (const l of LOCALES) {
      setNested(locales[l].data, key, translations[l], true);
    }
  }

  for (const l of LOCALES) {
    writeJson(locales[l].file, locales[l].data);
  }
  console.log(`Applied ${entries.length} translation key(s) to en.json, hi.json, mr.json.`);
}

const [, , command, ...rest] = process.argv;
switch (command) {
  case 'check':
    cmdCheck();
    break;
  case 'missing-defaults':
    cmdMissingDefaults();
    break;
  case 'add':
    cmdAdd(rest);
    break;
  case 'add-batch':
    cmdAddBatch(rest);
    break;
  default:
    console.error('Unknown command. Use: check | add | add-batch | missing-defaults');
    process.exit(1);
}
