# PHASE 02: Make online payments real or switch them off

You are working on **Gym Business OS**, a multi-gym management app for Indian gyms. Laravel 12 API in `backend/`, React 19 + TypeScript + Vite 6 + Tailwind 4 PWA in `frontend/`. Languages: English, Hindi, Marathi. Users include people with little schooling, on cheap Android phones. Windows machine; PHP 8.2, Node 24.

## Rules for this phase
1. Your memory is small (100k tokens). Read only the files named here. Before opening a file check its line count; over 400 lines, grep first and read ranges. Never open composer.lock, package-lock.json, vendor, node_modules, dist, `src/locales/*.json` or seeders in full.
2. Work ONLY on this phase and ONLY in "Files you may change". If another file must change, write it under "Needs follow-up" in your report instead. Exception: a one-line import or route needed to make your new file work.
3. Do not remove any existing feature, route or API field. Add, simplify, or move.
4. "Already checked" facts were verified on 1 Dec 2026 against commit 741ab3a plus the uncommitted frontend work: do not repeat that investigation. [PROVEN] = reproduced by running code. [SEEN] = seen in the running app. [READ] = read in the code, not run. Line numbers marked ~ may have moved: grep for the named code. If a fact no longer holds because an earlier phase fixed it, skip that step and say so.
5. Tenant safety: every new query on gym data goes through the gym scope. Outside a request use `CurrentGym::run($gym, fn)`. Never take gym_id from the client.
6. Migrations are additive, work on SQLite and MySQL 8, and have a down(). Never run `migrate:fresh` or seeders on the developer's database; tests use in-memory SQLite.
7. Every new visible text goes through t() with en, hi and mr. From Phase 5 on, add keys with `node frontend/scripts/i18n.mjs add`. Before that, use the default-value form of t().
8. No new dependency unless this prompt names it. No console errors. Keep it light.
9. Never ask for, print or store real keys or passwords.

## Start
- `git status` must be clean (Phase 00 is the only exception). `git switch -c improve/phase-02` from the previous phase's merged work.
- Read `docs/antigravity/PROGRESS.md` (short). Do not read the other phase files or the review.
- Plan in at most 10 lines, then build in small commits.

## Goal
No one may become "paid" without verified money. If Razorpay keys are missing, online pay is hidden instead of faked.

## Already checked (do not redo)
- [PROVEN] POST /billing/verify with a made-up payment id extends the gym's SaaS plan by a year, free. Unsigned POST /billing/webhook extends it another year.
- [PROVEN] Public visitor: `visitor-order` then `visitor-verify-payment` with a fake id and no signature → pass "paid" and attendance recorded.
- [PROVEN] Member: POST /member-portal/invoices/{id}/verify-payment with a made-up id marks dues "paid".
- [PROVEN] GET /whatsapp/webhook echoes hub_challenge with a wrong verify token.
- [READ] The Razorpay SDK is not in composer.json, so `class_exists(\Razorpay\Api\Api::class)` is always false and real orders are never created. Order ids are random strings. Signature is only checked if the caller chooses to send it. `visitorOrder` webhook passes signature null. `config/services.php` has no razorpay/whatsapp block; code calls env() at runtime, which returns null after `config:cache`.
- [READ] `BillingController::verify` takes any order by id without checking gym_id or status. Frontend: `Billing.tsx` ~64 invents `fakePaymentId`; `SelfCheckIn.tsx` ~409 and `MemberPortal.tsx` ~620 simulate payment; `MemberPortal.tsx` ~592 reads `razorpay_order_id` but the API returns `order_id`. No page loads checkout.razorpay.com.

## Files you may change
Backend: `config/services.php`, `app/Services/RazorpayService.php` (new), `BillingController.php`, `VisitorPassService.php`, `SelfCheckInController.php` (only visitorOrder, visitorVerifyPayment, razorpayWebhook), `MemberPortalController.php` (only createDuePaymentOrder, verifyDuePayment), `WhatsAppController.php` (only webhook), `.env.example`, `.env.production.example`, one new migration if needed, `tests/Feature/PaymentSecurityTest.php` (new), plus edits to existing tests that relied on fake payments.
Frontend: `src/lib/razorpay.ts` (new), and only the pay handlers in `Billing.tsx`, `SelfCheckIn.tsx`, `MemberPortal.tsx`.

## Steps
1. RazorpayService using Laravel `Http` (no new dependency): `enabled()`, `createOrder()`, `verifyCheckout(orderId,paymentId,signature)`, `fetchPayment()`, `verifyWebhook(rawBody, header)` with `hash_equals`. All config via `config('services.razorpay.*')`.
2. Every verify endpoint requires order id + signature; the order id must equal the one stored on that record (SaasOrder/VisitorPass/Invoice), belong to the same gym, and be unpaid. Amount comes from the stored order, never from the request. Store the ordered amount on the invoice order (migration if required).
3. If `!enabled()`: order endpoints return 503 `{code:'online_pay_off'}`; verify returns 422. Allow a fake path ONLY when `app()->environment('local','testing')` AND `PAYMENTS_FAKE=true` (default false); the response must carry `"fake":true`.
4. Webhooks: verify the raw-body signature (401 otherwise), idempotent by payment id, wrapped in `CurrentGym::run`. WhatsApp GET compares `hub_verify_token` with config; POST verifies `X-Hub-Signature-256`; the log lookup must use `withoutGlobalScopes()` (today it has no gym context and never matches).
5. Extract ONE private method for "apply SaaS payment" used by verify and webhook; also set `saas_plan_id` in the webhook path (it is skipped today). Lock the order row.
6. Frontend `openCheckout()` loads the script on demand. Remove all simulated payments. If the API says online pay is off: Billing shows "Pay by UPI/bank and send us the receipt"; visitor page shows "Pay at the counter"; the member portal hides Pay Now.

## Done when
Each PROVEN exploit has a test that now fails to exploit. `grep -rn "pay_sim_\|fakePaymentId\|sig_mock" frontend/src` is empty. All tests and the build pass.
## Leave for the human
Put real test-mode Razorpay keys in .env and do one real test payment. Never ask for or write live keys.

## Before you finish
1. `cd backend && php artisan test` (if you touched backend) and `cd frontend && npm run build` (if you touched frontend). Paste the real result lines. If something fails, fix it or report it; never delete or weaken a test to pass.
2. Check only this phase's screens at 375px and 1280px, light and dark, in Marathi.
3. Append to `docs/antigravity/PROGRESS.md`, at most 12 lines: phase, commit, what changed, new files/services/components and how to use them, test result, Needs follow-up, what you did NOT verify.
4. Stop. Do not start the next phase.
