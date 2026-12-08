// Owner journeys: password login, register import, reminder run.
import { expect, test } from '@playwright/test';
import { captureWindowOpen, password, rx, signIn, t, USERS } from './helpers';
import { makeMember, uniquePhone } from './fixtures';

test('1. owner logs in with email and password (en)', async ({ page }) => {
  await page.goto('/login');
  await page.getByRole('button', { name: new RegExp(t('en', 'auth.i_work_at_gym')) }).click();
  await page.getByPlaceholder(t('en', 'auth.login_placeholder')).fill(USERS.owner);
  await page.getByPlaceholder(t('en', 'auth.password_placeholder')).fill(password());
  await page.locator('form').getByRole('button', { name: t('en', 'auth.sign_in'), exact: true }).click();
  await expect(page.getByRole('heading', { level: 1, name: t('en', 'today.title') })).toBeVisible();
  await expect(page.getByRole('navigation', { name: t('en', 'ui.primary_navigation') })).toBeVisible();
});

test('10. owner imports members from a pasted register (mr)', async ({ page }) => {
  const a = uniquePhone();
  const b = uniquePhone();
  const sheet = ['Name\tPhone\tPlan\tStart\tEnd\tPaid\tDue', `Sunita Import\t${a}\tMonthly Standard\t01/12/2026\t30/12/2026\t2800\t0`, `Vikram Import\t${b}\tMonthly Standard\t01/12/2026\t30/12/2026\t1800\t1000`].join('\n');

  await signIn(page, USERS.owner, 'mr', '/members/import');
  await page.getByRole('textbox').first().fill(sheet);
  await page.getByRole('button', { name: t('mr', 'imp.next'), exact: true }).click();
  await page.getByRole('button', { name: t('mr', 'imp.checkRows'), exact: true }).click();
  await page.getByRole('button', { name: rx('mr', 'imp.addN') }).click();
  await expect(page.getByText(rx('mr', 'imp.doneTitle'))).toBeVisible();

  const res = await page.request.get(`/api/members?search=${b}`, { headers: { Authorization: `Bearer ${await page.evaluate(() => localStorage.getItem('gym_token'))}` } });
  const member = (await res.json()).data?.[0];
  expect(member?.first_name).toBe('Vikram');
  expect(Number(member?.outstanding_balance)).toBe(1000);
});

test('8. owner runs reminders and opens WhatsApp for a member (en)', async ({ page }) => {
  const opened = await captureWindowOpen(page);
  await makeMember(page.request, { first: 'Reminder', startOffset: -28, endOffset: 2 });

  await signIn(page, USERS.owner, 'en', '/reminders');
  await expect(page.getByRole('heading', { level: 2, name: rx('en', 'reminders.people_to_message') })).toBeVisible();
  // The run shows one person at a time: message whoever is first.
  const name = (await page.getByRole('main').getByRole('heading', { level: 3 }).first().textContent())!.trim();
  await page.getByRole('button', { name: t('en', 'reminders.open_whatsapp') }).click();

  await expect.poll(opened).toHaveLength(1);
  const url = new URL((await opened())[0]);
  expect(url.host).toBe('wa.me');
  expect(url.pathname).toMatch(/^\/91\d{10}$/);
  expect(url.searchParams.get('text')).toContain(name.split(' ')[0]);

  const ask = page.getByRole('dialog', { name: t('en', 'reminders.did_you_send') });
  await ask.getByRole('button', { name: t('en', 'reminders.yes_sent') }).click();
  await expect(ask).toBeHidden();
});
