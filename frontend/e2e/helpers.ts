// Shared helpers for the journeys: logins, language, and locale text lookups.
import { expect, type APIRequestContext, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

export type Lang = 'en' | 'hi' | 'mr';

export const USERS = {
  owner: 'owner@ironcore.in',
  manager: 'manager@ironcore.in',
  desk: 'reception@ironcore.in',
  trainer: 'trainer@ironcore.in',
} as const;

/** Random password set by prepare-db.mjs for every seeded login (never committed). */
export const password = (): string =>
  JSON.parse(readFileSync(resolve(import.meta.dirname, '.tmp/secret.json'), 'utf8')).password;

const locales: Partial<Record<Lang, Record<string, unknown>>> = {};
/** Text for a locale key, so the same journey checks real English and Marathi labels. */
function raw(lang: Lang, key: string): string {
  locales[lang] ??= JSON.parse(readFileSync(resolve(import.meta.dirname, `../src/locales/${lang}.json`), 'utf8'));
  const value = key.split('.').reduce<unknown>((node, part) => (node as Record<string, unknown> | undefined)?.[part], locales[lang]);
  if (typeof value !== 'string') throw new Error(`missing locale key ${lang}:${key}`);
  return value;
}

/** Exact text of a key without placeholders (for labels such as "Save member"). */
export const t = (lang: Lang, key: string): string => raw(lang, key);

/** A pattern for a key with {{placeholders}}: "Welcome, {{name}}" matches "Welcome, Mohit". */
export function rx(lang: Lang, key: string): RegExp {
  const parts = raw(lang, key).split(/\{\{[^}]+\}\}/).map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  return new RegExp(parts.join('.+?'));
}

/** dd/mm/yyyy for a day offset from today (the format a register uses). */
export function day(offset: number): string {
  const d = new Date(Date.now() + offset * 86_400_000);
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
}

/** Captures window.open calls (WhatsApp links) instead of opening new tabs. */
export async function captureWindowOpen(page: Page) {
  await page.addInitScript(() => {
    (window as unknown as { __opened: string[] }).__opened = [];
    window.open = ((url?: string | URL) => {
      (window as unknown as { __opened: string[] }).__opened.push(String(url));
      return null;
    }) as typeof window.open;
  });
  return () => page.evaluate(() => (window as unknown as { __opened: string[] }).__opened);
}

export async function apiLogin(request: APIRequestContext, login: string) {
  const res = await request.post('/api/login', { data: { login, password: password() } });
  expect(res.ok(), `login ${login}`).toBeTruthy();
  return (await res.json()) as { token: string; user: { id: number; gym?: { id: number } } & Record<string, unknown> };
}

/** Logs in through the API and opens the app already signed in, in the given language. */
export async function signIn(page: Page, login: string, lang: Lang, path = '/') {
  const { token, user } = await apiLogin(page.request, login);
  await page.request.put('/api/me/language', { data: { language: lang }, headers: { Authorization: `Bearer ${token}` } });
  await page.goto('/login');
  await page.evaluate(
    ([tk, u, l]) => {
      localStorage.setItem('gym_token', tk as string);
      localStorage.setItem('gym_cached_user', JSON.stringify({ ...(u as object), language: l }));
      localStorage.setItem('gym_user_language', l as string);
      localStorage.setItem(`gym_setup_ok_${(u as { gym?: { id: number } }).gym?.id ?? 0}`, '1');
    },
    [token, user, lang] as const,
  );
  await page.goto(path);
  return { token, user };
}

/** Authorised API call with the gym/branch headers the app sends. */
export function api(request: APIRequestContext, token: string) {
  const headers = { Authorization: `Bearer ${token}`, Accept: 'application/json' };
  return {
    get: (url: string) => request.get(`/api${url}`, { headers }),
    post: (url: string, data: unknown) => request.post(`/api${url}`, { headers, data }),
    put: (url: string, data: unknown) => request.put(`/api${url}`, { headers, data }),
  };
}
