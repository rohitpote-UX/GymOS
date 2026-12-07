// Accessibility sweep: axe + tap-target size on the main screens, per language.
// Run against a local dev server with a seeded test database (never real data):
//   A11Y_BASE=http://localhost:5180 A11Y_LOGIN=<seeded login> A11Y_PASSWORD=<seeded password> node scripts/a11y.mjs mr hi
// Uses the installed Chrome (or Edge) through playwright-core; no browser download needed.
import { chromium } from 'playwright-core';
import { AxeBuilder } from '@axe-core/playwright';

const BASE = process.env.A11Y_BASE || 'http://localhost:5180';
const LOGIN = process.env.A11Y_LOGIN;
const PASSWORD = process.env.A11Y_PASSWORD;
const LANGS = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const WIDTH = Number(process.env.A11Y_WIDTH || 375);
const ROUTES = (process.env.A11Y_ROUTES ||
  '/,/members,/members/import,/attendance,/payments,/leads,/reminders,/expenses,/inventory,/reports,/plans,/staff,/settings').split(',');
const MIN = 44;

if (!LOGIN || !PASSWORD) {
  console.error('Set A11Y_LOGIN and A11Y_PASSWORD (seeded test user on a local server).');
  process.exit(2);
}

const channel = process.env.A11Y_CHANNEL || 'chrome';
const browser = await chromium.launch({ channel, headless: true });
const results = [];

for (const lang of LANGS.length ? LANGS : ['mr']) {
  const ctx = await browser.newContext({ viewport: { width: WIDTH, height: 812 }, locale: `${lang}-IN` });
  const page = await ctx.newPage();
  const login = await page.request.post(`${BASE}/api/login`, { data: { login: LOGIN, password: PASSWORD } });
  if (!login.ok()) throw new Error(`login failed: ${login.status()}`);
  const { token, user } = await login.json();
  await page.request.put(`${BASE}/api/me/language`, { data: { language: lang }, headers: { Authorization: `Bearer ${token}` } });
  await page.goto(`${BASE}/login`);
  await page.evaluate(
    ([tk, u, l]) => {
      localStorage.setItem('gym_token', tk);
      localStorage.setItem('gym_cached_user', JSON.stringify({ ...u, language: l }));
      localStorage.setItem('gym_user_language', l);
    },
    [token, user, lang],
  );

  for (const route of ROUTES) {
    await page.goto(`${BASE}${route}`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await page.waitForTimeout(600);
    const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
    const serious = axe.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
    const small = await page.evaluate((min) => {
      const sel = 'button, a[href], [role="button"], input:not([type="hidden"]), select, textarea, [role="tab"], [role="checkbox"], summary';
      const out = [];
      for (const el of document.querySelectorAll(sel)) {
        const r = el.getBoundingClientRect();
        const style = getComputedStyle(el);
        if (!r.width || !r.height || style.visibility === 'hidden' || style.display === 'none') continue;
        if (el.closest('[aria-hidden="true"], .sr-only')) continue;
        // Bars inside a chart are a graphic, not controls people must hit (WCAG 2.5.8 "essential").
        if (el.closest('svg')) continue;
        if (el.matches('input[type="checkbox"], input[type="radio"]') && el.closest('label')) {
          const lr = el.closest('label').getBoundingClientRect();
          if (lr.height >= min) continue;
        }
        // Inline text links inside a sentence are exempt (WCAG 2.5.8).
        if (el.tagName === 'A' && getComputedStyle(el.parentElement || el).display !== 'flex' && el.parentElement?.tagName === 'P') continue;
        // A text field counts as its box (the bordered wrapper) when that wrapper is tall enough.
        if (el.matches('input, select, textarea') && el.parentElement && el.parentElement.getBoundingClientRect().height >= min && r.width >= min) continue;
        if (r.height < min - 0.5 || r.width < min - 0.5) {
          const label = (el.getAttribute('aria-label') || el.textContent || el.getAttribute('placeholder') || el.tagName).trim().replace(/\s+/g, ' ');
          out.push(`${el.tagName.toLowerCase()} ${Math.round(r.width)}x${Math.round(r.height)} "${label.slice(0, 40)}"`);
        }
      }
      return out;
    }, MIN);
    results.push({ lang, route, serious: serious.map((v) => `${v.id} (${v.nodes.length})`), small });
    console.log(`[${lang}] ${route}  serious=${serious.length}  small=${small.length}`);
    for (const v of serious) console.log(`    axe ${v.impact} ${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`);
    if (process.argv.includes('--small')) for (const s of small.slice(0, 15)) console.log(`    small ${s}`);
  }
  await ctx.close();
}
await browser.close();

const totalSerious = results.reduce((n, r) => n + r.serious.length, 0);
const totalSmall = results.reduce((n, r) => n + r.small.length, 0);
console.log(`\nSUMMARY: ${results.length} screens, ${totalSerious} serious axe issues, ${totalSmall} small tap targets`);
process.exit(totalSerious ? 1 : 0);
