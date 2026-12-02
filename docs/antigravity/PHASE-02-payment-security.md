# PHASE 02: Make online payments real, safe, and paid to the right account

You are working on **Gym Business OS**, a multi-gym management app for Indian gyms. Laravel 12 API in `backend/`, React 19 + TypeScript + Vite 6 + Tailwind 4 PWA in `frontend/`. Languages: English, Hindi, Marathi. Users include people with little schooling, on cheap Android phones. Windows machine; PHP 8.2, Node 24.

## Rules for this phase
1. Your memory is small (100k tokens). Read only the files named here. Before opening a file check its line count; over 400 lines, grep first and read ranges. Never open composer.lock, package-lock.json, vendor, node_modules, dist, `src/locales/*.json` or seeders in full.
2. Work ONLY on this phase and ONLY in "Files you may change". If another file must change, write it under "Needs follow-up" in your report instead. Exception: a one-line import or route needed to make your new file work.
3. Do not remove any existing feature, route or API field. Add, simplify, or move.
4. "Already checked" facts were verified on 1-2 Dec 2026 up to commit 36fb095 (end of Phase 01): do not repeat that investigation. [PROVEN] = reproduced by running code. [SEEN] = seen in the running app. [READ] = read in the code, not run. Line numbers marked ~ may have moved: grep for the named code. If a fact no longer holds, skip that step and say so.
5. Tenant safety: every new query on gym data goes through the gym scope. Outside a logged-in request (webhooks, public pages) use `CurrentGym::run($gym, fn)` or `withoutGlobalScopes()` plus an explicit `gym_id`. Never take gym_id from the client.
6. Migrations are additive, work on SQLite and MySQL 8, and have a down(). Never run `migrate:fresh` or seeders on the developer's database; tests use in-memory SQLite.
7. Every new visible text goes through t() with en, hi and mr, using the default-value form of t() (the i18n script arrives in Phase 05).
8. No new dependency. Do NOT install the Razorpay PHP SDK or any npm package. Use Laravel's `Http` client and plain `fetch`/script tags.
9. Never ask for, print, log or store real keys. Tests use made-up keys such as `rzp_test_dummy` / `test_secret`.

## Start
- `git status` must be clean. `git log --oneline -1 main` must include Phase 01 (check that `backend/tests/Feature/RolePermissionTest.php` exists on main). If it does not, stop and say "Phase 01 is not merged".
- `git switch main` and `git switch -c improve/phase-02`.
- Read `docs/antigravity/PROGRESS.md` (short). Do not read the other phase files or the review.
- Plan in at most 10 lines, then build in small commits (one per step is good).

## Goal
Nobody may become "paid" without verified money. Money from members and visitors goes to the GYM's own Razorpay account. Only the gym's subscription to this app goes to the platform's account. If keys are missing, online payment is hidden instead of faked.

## Already checked (do not redo)
Holes:
- [PROVEN] POST /api/billing/verify with a made-up payment id and no signature extends the gym's subscription by a year. An unsigned POST /api/billing/webhook extends it again.
- [PROVEN] Public visitor flow: POST /api/self-check-in/visitor-order, then /visitor-verify-payment with a made-up payment id and no signature → pass "paid" and attendance recorded.
- [PROVEN] Member dues: POST /api/member-portal/invoices/{id}/verify-payment with a made-up id marks the invoice "paid".
- [PROVEN] GET /api/whatsapp/webhook echoes `hub_challenge` even with a wrong verify token.
Why [READ]:
- The Razorpay SDK is not installed, so `class_exists(\Razorpay\Api\Api::class)` in `VisitorPassService::createPendingPass` (~62-90) is always false. Every order id is a random `order_` string, so real checkout can never work.
- Signatures are checked only if the caller chooses to send one (`VisitorPassService::verifyAndConfirmPayment` ~132, `MemberPortalController::verifyDuePayment` ~289, `BillingController::verify` does not check at all). `handleWebhook` passes signature `null`. The amount for member dues comes from the request.
- `BillingController::verify` finds the order by id only: no gym check, no "already paid" check, no row lock. Its `webhook` repeats the logic but forgets to set `saas_plan_id`. `order()` makes a fake order id; `index()` returns key id via `env()`.
- `config/services.php` has no `razorpay` or `whatsapp` block; code calls `env()` at runtime in BillingController ~40, MemberPortalController ~265/289, SelfCheckInController ~588, VisitorPassService ~62/63/132, WhatsAppController ~61, WhatsAppService ~175/176. `env()` returns null once `config:cache` is used in production.
- One platform key is used for everything, so today member and visitor money would land in the platform's account. That is wrong for a SaaS: the gym must be paid directly.
- `WhatsAppController::webhook`: GET never compares `hub_verify_token`; POST is unsigned; `WhatsAppLog` uses the gym scope, so with no logged-in user the lookup never matches anything.
- Gym `settings` (JSON) are sent to EVERY user, members included, by `AuthController::presentUser` and to all staff by `SettingsController::show` (which returns the whole `$gym`). Secrets must never go in `settings`, and new secret columns must be in `Gym::$hidden`.
- `payments.payment_method` is an enum without `online` in migration `0001_01_01_000006` (~21), yet `collectInstallment` is called with `'online'` and SQLite tests pass. Check what MySQL would do; if it would fail, widen the column to `string(30)` in a new migration.
Frontend [READ]:
- `src/pages/Billing.tsx` ~52-80 invents `fakePaymentId` and `sig_mock_verified`.
- `src/pages/SelfCheckIn.tsx` ~350-440: if `window.Razorpay` is missing it simulates payment (`pay_sim_`); it never loads checkout.js; `order_id` is passed only if it starts with `order_`.
- `src/pages/MemberPortal.tsx` ~576-635: simulates payment when Razorpay is missing; reads `orderData.razorpay_order_id` and `amount_paise`, but the API returns `order_id` and `amount` in rupees; never sends `amount`, though the API requires it, so even the fake path returns 422.
- No page loads `https://checkout.razorpay.com/v1/checkout.js`.
Tests that use fake payment ids [READ]: `SmartFinanceAndUdharTest` test_15 and test_16 (~470-530); `SmartGymQrCheckInTest` visitor order (~288), verification (~322), idempotency (~369). They must keep testing the same behaviour, now with valid signatures.

## Files you may change
Backend: `config/services.php`, `.env.example`, `.env.production.example`, `app/Services/RazorpayService.php` (new), `app/Services/PaymentGatewayResolver.php` (new), `app/Http/Controllers/Api/RazorpayWebhookController.php` (new), `app/Http/Controllers/Api/OnlinePaymentSettingsController.php` (new), `BillingController.php`, `VisitorPassService.php`, `SelfCheckInController.php` (only visitorOrder, visitorVerifyPayment, razorpayWebhook), `MemberPortalController.php` (only createDuePaymentOrder, verifyDuePayment), `WhatsAppController.php` (only webhook and the `$metaConfigured` line), `WhatsAppService.php` (only the two `env()` lines), `app/Models/Gym.php` (casts, hidden, helpers), `app/Models/Invoice.php` (fillable/casts), `app/Models/SaasOrder.php` (casts), `routes/api.php`, new migrations, `tests/Feature/PaymentSecurityTest.php` (new), the 5 tests listed above.
Frontend: `src/lib/razorpay.ts` (new), only the pay handlers and their messages in `Billing.tsx`, `SelfCheckIn.tsx`, `MemberPortal.tsx`, and one new card in `Settings.tsx`.

## Step 1. Config
`config/services.php`:
```php
'razorpay' => [
    'key_id' => env('RAZORPAY_KEY_ID'),           // platform account: only for gym subscriptions
    'key_secret' => env('RAZORPAY_KEY_SECRET'),
    'webhook_secret' => env('RAZORPAY_WEBHOOK_SECRET'),
],
'payments' => ['fake' => env('PAYMENTS_FAKE', false)],
'whatsapp' => [
    'token' => env('WHATSAPP_TOKEN'),
    'phone_number_id' => env('WHATSAPP_PHONE_NUMBER_ID'),
    'verify_token' => env('WHATSAPP_WEBHOOK_VERIFY_TOKEN'),
    'app_secret' => env('WHATSAPP_APP_SECRET'),
],
```
Replace every `env('RAZORPAY_…')` / `env('WHATSAPP_…')` in app code with `config()`. Afterwards `grep -rn "env(" backend/app` must return nothing. Add the keys, empty, to both `.env` example files with a one-line comment each. Do not touch the real `.env`.

## Step 2. RazorpayService (no SDK)
`new RazorpayService(string $keyId, string $keySecret, ?string $webhookSecret)`:
- `createOrder(int $amountPaise, string $receipt, array $notes): array`: POST `https://api.razorpay.com/v1/orders` with basic auth (key id, secret), JSON `amount`, `currency: INR`, `receipt` (max 40 chars), `notes`. 10 s timeout. Failure → throw a `PaymentGatewayException` with a safe message; log without secrets.
- `verifyCheckoutSignature(string $orderId, string $paymentId, string $signature): bool`: `hash_equals(hash_hmac('sha256', "$orderId|$paymentId", $keySecret), $signature)`.
- `verifyWebhookSignature(string $rawBody, ?string $header): bool`: HMAC-SHA256 of the RAW body with the webhook secret, `hash_equals`.
- No `fetchPayment` needed in this phase.

`PaymentGatewayResolver`:
- `forPlatform(): ?RazorpayService`: platform keys from config; null if missing.
- `forGym(Gym $gym): ?RazorpayService`: the gym's own keys (step 3); null if missing or disabled.
- Fake mode only when `app()->environment('local','testing') && config('services.payments.fake')`: returns a `FakeRazorpayService` (in the same file is fine) that creates `order_fake_…` ids and accepts signature `fake_ok`. Every response made with it carries `"fake": true`. In production this path must be impossible.

## Step 3. Gym's own Razorpay account
Migration on `gyms`: `razorpay_key_id` (string, nullable), `razorpay_key_secret` (text, nullable), `razorpay_webhook_secret` (text, nullable), `online_payments_enabled` (boolean, default false).
In `Gym`: casts `encrypted` for both secrets, all three columns in `$hidden`. Add `hasOnlinePayments(): bool`: enabled + key id + secret present.
`OnlinePaymentSettingsController` with routes inside the tenant group, permission `settings.edit` (owner):
- GET `/settings/online-payments` → `{ enabled, key_id_masked: "rzp_live_••••1234", has_secret, has_webhook_secret, webhook_url }`. Never return a secret.
- PUT same path → validate `key_id` matches `^rzp_(test|live)_[A-Za-z0-9]+$`; secrets write-only (empty input = keep old); `enabled` allowed only if key id + secret exist. Audit log without the values.
- POST `/settings/online-payments/test` → creates a ₹1 order (100 paise) with the gym's keys and returns ok / the gateway's error message. It does NOT charge anyone.
`webhook_url` = `{APP_URL}/api/webhooks/razorpay/gym/{gym slug}`.

## Step 4. Gym subscription (BillingController)
- `index`: return `online_pay_available` (platform keys present) and `razorpay_key_id` from config (public key only); never a fallback placeholder.
- `order`: if no platform gateway → 503 `{code:'online_pay_off', message:'Online payment is not set up yet. Please contact support to renew.'}`. Else create a real order: amount in paise = `round(amount*100)`, receipt `SAAS-…`, notes `{type:'saas', gym_id, saas_order_id}`. Store the real Razorpay order id.
- `verify`: requires `razorpay_order_id`, `razorpay_payment_id`, `razorpay_signature`. Inside a transaction: lock the `saas_orders` row of the CURRENT gym with that order id (404 otherwise); if already `paid` return 200 with the existing payment; verify the signature (422 "Payment could not be verified" if bad); then call ONE private `applySaasPayment(SaasOrder $order, string $paymentId, array $payload)`.
- `applySaasPayment`: idempotent by `razorpay_payment_id`; creates `SaasPayment`; marks order paid; extends `subscription_expires_at` from the later of now/current expiry; sets `status` active AND `saas_plan_id`; audit log. Webhook and verify both use it.
- The old `/api/billing/webhook` route stays and calls the new webhook controller in platform mode.

## Step 5. Visitor pass (gym account)
- `getPassPricing`/info: add `online_pay_available = $gym->hasOnlinePayments() || fake`. If false, the public page shows only "Pay at the counter" (existing manual registration by staff stays).
- `visitorOrder`: if not available → 422 `{code:'online_pay_off'}`. Else create a real order on the GYM's account; notes `{type:'visitor_pass', gym_id, branch_id, pass_code}`; store order id on the pass. Response: `order_id`, `razorpay_key_id` (the gym's public key id), `amount_paise`, plus today's fields. Remove the `rzp_test_public_demo` fallback.
- `visitorVerifyPayment`: requires order id and signature. Lock the pass by `pass_code`, then `razorpay_order_id` must equal the stored one; already paid → return the existing result; verify with the gym's keys; then confirm. `handleWebhook` must no longer call verify with `null`: move the "mark paid + attendance" code into a private `markPassPaid()` used by both, after each path has done its own check.
- Abuse guard: a pass in `pending` for more than 30 minutes cannot be verified (422 "Order expired, please try again").

## Step 6. Member dues (gym account)
- Migration on `invoices`: `online_order_amount` decimal(10,2) nullable, `online_order_created_at` timestamp nullable.
- `createDuePaymentOrder`: gym must have online payments, else 422 `{code:'online_pay_off'}`. Amount = `min(balance_due, request amount if given)`, minimum ₹1. Create the order on the gym's account with notes `{type:'invoice', gym_id, invoice_id}`; store order id + amount + time on the invoice. Response: `order_id`, `amount` (rupees), `amount_paise`, `razorpay_key_id`, `invoice_number`, `currency`.
- `verifyDuePayment`: requires order id + payment id + signature; `amount` is no longer required and is IGNORED. The order id must equal `invoice.razorpay_order_id`; verify the signature; collect exactly `online_order_amount` via `FinanceService::collectInstallment(..., clientUuid: $paymentId)` (keeps idempotency); then clear the order fields. A second call with the same payment id returns the first result.
- If the balance became smaller than the order amount (paid at the counter meanwhile), collect only the balance and add a note "Excess ₹X paid online, refund or adjust" to the payment notes and an action item for the gym. Do not lose the money record.

## Step 7. One webhook controller
Routes (public, outside auth, `throttle:120,1`):
- `POST /api/webhooks/razorpay/platform` (and keep `/api/billing/webhook` pointing here),
- `POST /api/webhooks/razorpay/gym/{gymSlug}` (and keep `/api/webhooks/razorpay/visitor-pass`: it looks the pass up by order id first, then uses that gym's secret).
Rules:
- Read the raw body (`$request->getContent()`), verify `X-Razorpay-Signature` with the right webhook secret BEFORE anything else; invalid or missing secret → 401 and nothing written.
- Handle `payment.captured` and `order.paid`; ignore others with 200.
- Use `notes.type` to route: `saas` → `applySaasPayment` (platform webhook only); `visitor_pass` → `markPassPaid`; `invoice` → same collection as step 6. The gym in the notes must equal the gym of the URL, and the order id must match the stored one.
- Everything idempotent by payment id; run inside `CurrentGym::run`.
- Always 200 for handled/duplicate events, so Razorpay stops retrying.

## Step 8. WhatsApp webhook
- GET: answer `hub_challenge` only if `hub_mode === 'subscribe'` and `hub_verify_token` equals `config('services.whatsapp.verify_token')` (non-empty); else 403.
- POST: verify `X-Hub-Signature-256` (`sha256=` + HMAC of the raw body with `app_secret`); else 401. Status lookup uses `WhatsAppLog::withoutGlobalScopes()->where('provider_message_id', …)`.
- If the token/secret are not configured, both return 403. No other WhatsApp change in this phase (Phase 12 handles it).

## Step 9. Frontend
`src/lib/razorpay.ts`:
- `loadCheckout(): Promise<boolean>` injects `https://checkout.razorpay.com/v1/checkout.js` once, 15 s timeout.
- `openCheckout(opts): Promise<{razorpay_payment_id, razorpay_order_id, razorpay_signature} | null>` resolves null on close; rejects with the gateway error text on `payment.failed`.
- If the response has `fake: true` (local only), skip the script and resolve with `{…, razorpay_signature: 'fake_ok'}` after a "Test payment" confirm. No other simulation anywhere.
Pages:
- Billing.tsx: real flow order → checkout → verify → refreshMe. If `online_pay_available` is false or the order returns `online_pay_off`: hide Pay buttons and show "Online payment is not set up yet. Contact support to renew." Keep the plan list visible.
- SelfCheckIn.tsx: visitor form shows the online button only if `online_pay_available`; otherwise one clear line "Please pay at the reception counter" (staff use the existing manual register). Remove `simulatingPayment` UI. Pass `order_id` always.
- MemberPortal.tsx: show "Pay now" only if the profile/payments API says online pay is available (add a boolean `online_pay_available` to the existing `/member-portal/payments` response). Use `amount_paise` and `order_id` from the new response; success message uses the amount actually paid.
- Settings.tsx (owner only): small card "Online payments (Razorpay)": status pill, key id input, two password inputs (placeholder "Saved, leave empty to keep"), enable switch, "Test connection", the webhook URL with a copy button, and one plain line: "Money from members and visitors goes directly to this Razorpay account."
All new texts via t() default values; mobile-first; 44px controls.

## Step 10. Tests
Update the 5 old tests: in `setUp` set `config(['services.payments.fake' => false])`, give the test gym keys (`rzp_test_dummy`/`test_secret`, `online_payments_enabled` true), `Http::fake()` the orders endpoint to return `{id:'order_TEST123', amount:…}`, and compute valid signatures with `hash_hmac`. They must assert the same outcomes as before.
`PaymentSecurityTest` (each PROVEN hole first, failing, then fixed):
1. Billing verify: wrong signature → 422, subscription unchanged; missing signature → 422.
2. Billing verify with another gym's order id → 404.
3. Billing verify twice with the same payment → one SaasPayment, one extension.
4. Unsigned or wrongly signed platform webhook → 401, nothing changes; correctly signed → extends once and sets `saas_plan_id`.
5. Visitor: fake id / no signature → 422, pass stays pending, no attendance row; valid → paid + 1 attendance; replay → same pass, still 1 attendance.
6. Visitor order when the gym has no keys → 422 `online_pay_off`.
7. Member dues: made-up id → 422; valid signature → invoice reduced by exactly `online_order_amount`, even if the request says another `amount`; replay → one payment.
8. Gym webhook with the wrong gym slug or another gym's order → no change.
9. Gym secrets never appear in GET /me, GET /settings, GET /settings/online-payments responses (assert the JSON does not contain the secret strings).
10. Fake mode returns 503/422 when `app()->environment('production')` even if `PAYMENTS_FAKE=true`.
11. WhatsApp GET with wrong token → 403; right token → challenge; POST unsigned → 401.

## Done when
- `cd backend && php artisan test`: all old + new tests pass (paste the summary line).
- `grep -rn "pay_sim_\|fakePaymentId\|sig_mock\|rzp_test_public_demo\|rzp_test_placeholder" backend/app frontend/src` → nothing. `grep -rn "env(" backend/app` → nothing.
- `cd frontend && npm run build` passes.
- In the browser (local, no keys): Billing shows the "not set up" message; the public visitor page shows "pay at the counter"; the member portal hides Pay now; Settings shows the Razorpay card to the owner only. With `PAYMENTS_FAKE=true` locally, the fake path works and is labelled as a test.

## Leave for the human (write these in the report)
1. Create a Razorpay TEST account, put test keys in `.env` (platform) and in Settings (a gym), and do one real test payment for each of: subscription, visitor pass, member dues.
2. In the Razorpay dashboard add both webhook URLs with their secrets, events `payment.captured` and `order.paid`.
3. Before going live, check with Razorpay whether the platform account may sell gym subscriptions as configured, and keep live keys only on the server.

## Before you finish
1. Paste the real result lines of the test run and the build. If something fails, fix it or report it; never delete or weaken a test to make it pass.
2. Check only this phase's screens at 375px and 1280px, light and dark, in Marathi.
3. Append to `docs/antigravity/PROGRESS.md`, at most 12 lines: phase, commit, what changed, new files/services and how to use them, test result, Needs follow-up, what you did NOT verify.
4. Stop. Do not start the next phase.
