// Front desk journeys: add member, renew with part payment, UPI, WhatsApp receipt,
// check-in, expired refusal, close day, and what the desk is not allowed to do.
import { expect, test, type Page } from '@playwright/test';
import { api, apiLogin, captureWindowOpen, rx, signIn, t, USERS, type Lang } from './helpers';
import { ensureUpi, makeMember, uniquePhone } from './fixtures';

const token = (page: Page) => page.evaluate(() => localStorage.getItem('gym_token') as string);

/** Counter: open the member, choose "Renew", land on the payment step. */
async function openRenew(page: Page, lang: Lang, memberId: number) {
  await signIn(page, USERS.desk, lang, `/counter?member_id=${memberId}&mode=renew`);
  await page.getByRole('button', { name: rx(lang, 'counter.renew_plan') }).click();
  await expect(page.getByRole('spinbutton', { name: t(lang, 'counter.amount_label') })).toBeVisible();
}

/** Press the main "Renew for ₹…" button. The member was set up seconds ago, so the
 *  2-minute duplicate-sale guard asks first; the desk answers "Sell again". */
async function submitRenew(page: Page, lang: Lang) {
  await page.getByRole('button', { name: rx(lang, 'counter.renew_cta') }).click();
  await answerDuplicate(page, lang);
}

async function answerDuplicate(page: Page, lang: Lang) {
  const again = page.getByRole('button', { name: t(lang, 'members.sell_again') });
  const shown = await again.waitFor({ state: 'visible', timeout: 4000 }).then(() => true, () => false);
  if (shown) await again.click();
  return shown;
}

test('2. front desk adds a new member (mr)', async ({ page }) => {
  const phone = uniquePhone();
  await signIn(page, USERS.desk, 'mr', '/members');
  await page.getByRole('main').getByRole('button', { name: t('mr', 'members.add_btn') }).first().click();
  const sheet = page.getByRole('dialog', { name: t('mr', 'members.add_btn') });
  await sheet.getByRole('textbox', { name: t('mr', 'members.phone_label') }).fill(phone);
  await sheet.getByRole('textbox', { name: t('mr', 'members.first_name_label') }).fill('Ganesh');
  await sheet.getByRole('textbox', { name: t('mr', 'members.last_name_label') }).fill('Pawar');
  await sheet.getByRole('button', { name: t('mr', 'members.save_member') }).click();
  await expect(sheet).toBeHidden();

  const found = await (await api(page.request, await token(page)).get(`/members?search=${phone}`)).json();
  expect(found.data?.[0]?.first_name).toBe('Ganesh');
});

test('3. front desk renews with part payment and the rest becomes baaki (en)', async ({ page }) => {
  const m = await makeMember(page.request, { first: 'Part', startOffset: -25, endOffset: 5 });
  await openRenew(page, 'en', m.id);
  await page.getByRole('spinbutton', { name: t('en', 'counter.amount_label') }).fill('1000');
  await expect(page.getByText(t('en', 'counter.when_pay_rest'))).toBeVisible();
  await submitRenew(page, 'en');
  await expect(page.getByRole('heading', { name: rx('en', 'counter.received_title') })).toBeVisible();

  const member = (await (await api(page.request, await token(page)).get(`/members?search=${m.phone}`)).json()).data?.[0] ?? {};
  expect(Number(member.outstanding_balance)).toBeGreaterThan(0);
});

test('4. front desk takes UPI and confirms the money came (mr)', async ({ page }) => {
  await ensureUpi(page.request);
  const m = await makeMember(page.request, { first: 'Upi', startOffset: -25, endOffset: 5 });
  await openRenew(page, 'mr', m.id);
  await page.getByRole('button', { name: t('mr', 'today.upi'), exact: true }).click();
  await submitRenew(page, 'mr');
  await expect(page.getByText(t('mr', 'counter.upi_check_bank'))).toBeVisible();
  await page.getByRole('button', { name: t('mr', 'counter.money_received') }).click();
  // After 'Sell again' the QR shows once more; the desk confirms the money again.
  if (await answerDuplicate(page, 'mr')) await page.getByRole('button', { name: t('mr', 'counter.money_received') }).click();
  await expect(page.getByRole('heading', { name: rx('mr', 'counter.received_title') })).toBeVisible();
});

test('5. front desk sends the receipt on WhatsApp (en)', async ({ page }) => {
  const opened = await captureWindowOpen(page);
  const m = await makeMember(page.request, { first: 'Receipt', startOffset: -25, endOffset: 5 });
  await openRenew(page, 'en', m.id);
  await submitRenew(page, 'en');
  await page.getByRole('button', { name: t('en', 'counter.send_whatsapp') }).click();

  await expect.poll(opened).toHaveLength(1);
  const url = new URL((await opened())[0]);
  expect(url.host).toBe('wa.me');
  expect(url.pathname).toBe(`/91${m.phone}`);
  expect(url.searchParams.get('text')).toMatch(/REC\//);
});

test('6. front desk checks a member in (mr)', async ({ page }) => {
  const m = await makeMember(page.request, { first: 'Hazri', startOffset: -5, endOffset: 25 });
  await signIn(page, USERS.desk, 'mr', '/attendance');
  await page.getByRole('searchbox', { name: t('mr', 'checkin.search') }).fill(m.phone);
  await page.getByRole('button', { name: new RegExp(m.name) }).click();
  await expect(page.getByRole('status').getByText(rx('mr', 'checkin.welcome'))).toBeVisible();
  await expect(page.getByText(m.name).last()).toBeVisible();
});

test('7. expired member is stopped at check-in (en)', async ({ page }) => {
  const m = await makeMember(page.request, { first: 'Expired', startOffset: -70, endOffset: -40 });
  await signIn(page, USERS.desk, 'en', '/attendance');
  await page.getByRole('searchbox', { name: t('en', 'checkin.search') }).fill(m.phone);
  await page.getByRole('button', { name: new RegExp(m.name) }).click();
  const status = page.getByRole('status');
  await expect(status.getByText(rx('en', 'checkin.expired_on'))).toBeVisible();
  await expect(status.getByRole('button', { name: t('en', 'checkin.allow_once') })).toBeVisible();
  await expect(status.getByText(rx('en', 'checkin.welcome'))).toHaveCount(0);
});

test('9. front desk closes the day (mr)', async ({ page }) => {
  await signIn(page, USERS.desk, 'mr', '/cash-closing');
  const closed = page.getByRole('heading', { name: t('mr', 'money.closed_today') });
  const next = page.getByRole('button', { name: t('mr', 'common.next'), exact: true });
  await expect(next.or(closed)).toBeVisible();
  if (await closed.isVisible()) test.skip(true, 'day already closed in this database; run with a fresh e2e DB');
  await next.click();
  const reason = page.getByRole('radio', { name: t('mr', 'cash.reason_mistake') });
  if (await reason.isVisible()) await reason.click();
  await page.getByRole('button', { name: t('mr', 'cash.confirm_close') }).click();
  await expect(page.getByRole('heading', { name: t('mr', 'money.closed_today') })).toBeVisible();
  // The fixed "Should be" / "You counted" labels never show raw {{placeholders}} again.
  await expect(page.getByText(/\{\{/)).toHaveCount(0);
});

test('12. staff cannot do what their job does not allow (mr desk, en trainer)', async ({ page }) => {
  await signIn(page, USERS.desk, 'mr', '/members/import');
  await expect(page.getByRole('heading', { name: t('mr', 'imp.noAccess') })).toBeVisible();
  const desk = await token(page);
  const refused = await api(page.request, desk).post('/member-imports', { rows: [{ name: 'X Y', phone: uniquePhone() }], plan_map: {} });
  expect(refused.status()).toBe(403);

  const trainer = await apiLogin(page.request, USERS.trainer);
  expect((await api(page.request, trainer.token).get('/payments')).status()).toBe(403);
  await signIn(page, USERS.trainer, 'en', '/payments');
  await expect(page).toHaveURL(/\/trainer-portal/);
});
