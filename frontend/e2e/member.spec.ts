// Member journey: the WhatsApp app link from the gym, first PIN, member app opens.
import { expect, test } from '@playwright/test';
import { api, apiLogin, t, USERS } from './helpers';
import { makeMember } from './fixtures';

test('11. member opens the app link and sets a PIN (mr)', async ({ page }) => {
  const m = await makeMember(page.request, { first: 'Member', startOffset: -3, endOffset: 27 });
  const desk = await apiLogin(page.request, USERS.desk);
  const res = await api(page.request, desk.token).post(`/members/${m.id}/app-access`, { language: 'mr' });
  expect(res.status()).toBe(201);
  const { url } = await res.json();

  await page.goto(new URL(url).pathname);
  await page.getByRole('button', { name: 'मराठी', exact: true }).click();
  await page.getByRole('textbox', { name: t('mr', 'auth.enter_pin') }).fill('4826');
  await page.getByRole('textbox', { name: t('mr', 'auth.confirm_pin') }).fill('4826');
  await page.getByRole('button', { name: t('mr', 'auth.save_and_open_app') }).click();

  await expect(page).toHaveURL(/\/portal/);
  await expect(page.getByRole('heading', { name: new RegExp(m.first) })).toBeVisible();
  await expect(page.getByRole('navigation', { name: t('mr', 'ui.member_navigation') })).toBeVisible();
});
