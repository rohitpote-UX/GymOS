# PHASE 09: The counter: take a fee or renew in 30 seconds, UPI QR, WhatsApp receipt

You are working on **Gym Business OS**, a multi-gym management app for Indian gyms. Laravel 12 API in `backend/`, React 19 + TypeScript + Vite 6 + Tailwind 4 PWA in `frontend/`. Languages: English, Hindi, Marathi. Users include people with little schooling, on cheap Android phones. Windows machine; PHP 8.2, Node 24.

## Keep it simple
This is the screen front desk staff use 50 times a day. Fewer fields, bigger buttons, fewer taps. The clean, calm look of Today and Members is the reference. No decoration, no extra steps "for later", no new colours. If a choice is rarely needed, hide it behind one "More" link.

## Rules for this phase
1. Your memory is small (100k tokens). Read only the files named here. Before opening a file check its line count; over 400 lines, grep first and read ranges. `PendingPayments.tsx` (1,230 lines) and `Settings.tsx` (924) are read by ranges only. Never open package-lock.json, node_modules, dist, `src/locales/*.json` (use `node scripts/i18n.mjs`) or seeders in full.
2. Work ONLY on this phase and ONLY in "Files you may change". If another file must change, write it under "Needs follow-up" in your report instead. Exception: a one-line import or route needed to make your new file work.
3. Do not remove any existing feature, route or API field. Old screens keep working; they just open the new flow instead of their own forms.
4. "Already checked" facts were verified on 6 Dec 2026 at commit e55d21a (main, after Phases 08 and 07C): do not repeat that investigation. [PROVEN] = measured by running code. [SEEN] = seen in the running app. [READ] = read in the code. Line numbers marked ~ may have moved: grep for the named code.
5. Money rules live on the server (Phase 04A/04B). The UI never computes discounts, dues or totals on its own; it shows what the server returns.
6. Tenant safety: every query through the gym scope; never take gym_id from the client; respect permissions (`payments.record`, `payments.refund`, `members.view`).
7. Every new visible text goes through t() with en, hi and mr (`node scripts/i18n.mjs add …`). Plain spoken words.
8. Look and feel: follow `docs/antigravity/THEME.md`: kit components, tokens only, one red main action per screen, green only for paid/received, `npm run theme:lint -- --strict` clean for the files you touch.
9. No new dependency (`qrcode.react` 4.2 is already installed). No console errors. Never ask for, print or store real keys or passwords.

## Start
- `git status` must be clean. On `main`, `frontend/scripts/theme-lint.mjs` and `frontend/src/pages/members/MembersPage.tsx` must exist. If not, stop and say what is missing.
- `git switch main` and `git switch -c improve/phase-09`.
- Read `docs/antigravity/PROGRESS.md` (short) and `docs/antigravity/THEME.md`.
- Plan in at most 10 lines, then build in small commits (one per step).

## Goal
One flow for all money coming in at the desk: clear a due, renew, or sell a new plan. Known member renewing: ≤ 6 taps. Paid by UPI: the gym's QR with the exact amount appears on screen. Every success ends with a WhatsApp receipt in the member's language. A double tap, a refresh or bad internet never creates two receipts.

## Already checked (do not redo)
Where money is taken today [READ]:
- `src/pages/Payments.tsx` (681 lines): its own collect modal opens on `?action=new` (~80) with `?member_id=` (~92); loads `/members?per_page=100` and `/membership-plans?active=1` (~118); submits `POST /payments` through `submitWithOutbox` (~156); refund via `POST /payments/{id}/refund` (~182, one `alert` ~194); WhatsApp receipt via `lib/whatsapp.ts` (~210).
- `src/pages/PendingPayments.tsx` (1,230 lines): its own collect modal (~752 onward, state ~114) → `POST /pending-payments/{id}/collect` via `submitWithOutbox` (~204), checks amount ≤ balance (~188); reminder `POST …/reminder` (~227).
- Members (Phase 08): `pages/members/hooks/useMemberDetail.ts` renews (`POST /member-memberships/renew` with `client_uuid` ~223) and collects (`/pending-payments/{id}/collect` ~266 or `/payments` ~272); sheets `dialogs/RenewSheet.tsx` (159 lines) and `dialogs/CollectSheet.tsx` (95). Profile "Take fee" navigates to `/payments?action=new&member_id=` (`MemberProfile.tsx` ~190).
- Entry points that already link to `/payments?action=new[&member_id=]`: Today `WorkCard.tsx` ~95, `components/shell/PlusSheet.tsx` ~33, `MemberProfile.tsx` ~190.
Server [READ]:
- Sale: `MembershipSaleService::sell()` (04A) via `POST /member-memberships/renew` (validates discount by role, refuses overpay with 422, 409 `possible_duplicate` within 120 s unless `force`, idempotent on `client_uuid`) → response `{ message, membership, invoice, payment, member }`.
- Clear a due: `POST /pending-payments/{invoice}/collect` (`amount`, `payment_method` in cash|upi|card|online|bank_transfer|cheque, `payment_date`, `reference_id` ≤100, `notes`, `client_uuid`) → `{ message, payment, invoice }`. `POST /payments` without plan allocates to the oldest open invoices; with no open due it returns 422.
- `PaymentController` accepts methods cash|upi|card|bank_transfer|cheque (no `online`), the others also accept `online`.
- Nothing in the app stores a gym UPI ID; there is no receipt page; `lib/whatsapp.ts` (79 lines) builds English-only receipt text.
- `lib/outbox.ts` (Phase 05) queues fee collection offline per gym+user and keeps `client_uuid`.

## Files you may change
Frontend: new `src/features/counter/` (`CounterPage.tsx`, `StepWho.tsx`, `StepWhat.tsx`, `StepPay.tsx`, `UpiQr.tsx`, `SuccessScreen.tsx`, `useCounter.ts`, `receiptText.ts`, `types.ts`), `src/lib/upi.ts` (new), `src/lib/whatsapp.ts`, `src/pages/ReceiptPublic.tsx` (new), `src/App.tsx` (routes), and ONLY the entry points: `Payments.tsx` (open the counter instead of its modal), `PendingPayments.tsx` (Collect button opens the counter), `pages/members/MemberProfile.tsx`, `pages/members/dialogs/RenewSheet.tsx` and `CollectSheet.tsx` (open the counter), `pages/today/WorkCard.tsx`, `components/shell/PlusSheet.tsx` (link targets only), the UPI/receipt card in `Settings.tsx`, locale keys via the script.
Backend: `SettingsController.php` (accept and return the new keys), `app/Http/Controllers/Api/ReceiptController.php` (new), `app/Http/Controllers/Api/PaymentController.php` (only a new `void` action), `PendingPaymentController.php` (only to accept `next_due_date`), routes, `tests/Feature/CounterFlowTest.php` (new).

## Step 1. Settings: UPI and receipt (owner only, `settings.edit`)
- Gym settings keys: `upi_id` (validate `^[a-zA-Z0-9.\-_]{2,256}@[a-zA-Z][a-zA-Z0-9]{1,64}$`), `upi_payee_name` (≤ 50), `receipt_footer` (≤ 120, e.g. "Thank you, see you tomorrow!"), `receipt_language` (`member` (default) | `en` | `hi` | `mr`).
- Settings page: one small card "UPI and receipts" with these four fields and a live preview of the QR (₹1). Plain words: "Members scan this QR to pay you directly."

## Step 2. The counter route
- Route `/counter` (staff with `payments.record`), full-screen on phones (no bottom bar), with a back arrow. Query params: `member_id`, `mode` (`due` | `renew` | `new` | `any`), `invoice_id`, `plan_id`.
- Repoint entry points: PlusSheet "Take fee" → `/counter`; Today `take_fee` → `/counter?member_id=…&mode=due`, `renew` → `/counter?member_id=…&mode=renew`; Member profile Renew → `/counter?member_id=…&mode=renew`, Take fee → `/counter?member_id=…`; Payments `?action=new[&member_id]` → redirect to `/counter[?member_id]`; PendingPayments "Collect" → `/counter?invoice_id=…`; RenewSheet/CollectSheet become thin openers of the counter (keep their exports so nothing breaks).
- State is kept in `sessionStorage` (`counter:{userId}`) so a refresh or phone call does not lose the half-filled form. Cleared on success or Cancel.

## Step 3. Three steps, big and simple
1. **Who** (skipped when `member_id`/`invoice_id` is given): `SearchBox` (name, 4+ digits of phone, member code), the 5 most recent members helped today as chips, and a "Scan pass" button only if the camera feature already exists (otherwise hide it; Phase 10 adds it). Tap a person → step 2.
2. **What**: cards built from the server data of that member, most likely first:
   - "Clear due ₹X" (if open invoices; one card per invoice if more than one, oldest first)
   - "Renew <current plan> · ₹Y · till <date>" (if they have a plan)
   - "New plan" (opens a plan list: name, days, price)
   - "Other amount" (part payment against dues)
   Only one choice; tap → step 3.
3. **Pay**: amount pre-filled (due, or plan price); chips **Full** and **Half** (and **₹500 / ₹1000** for dues); payment mode as 3 big buttons **Cash**, **UPI**, **Card** (+ "More" → bank transfer, cheque). Discount only behind a small "Give discount" link, limited by the server (show the server's 422 message as-is). If the amount is less than the total: "When will they pay the rest?" chips **3 days**, **7 days**, **15 days**, **Pick date** (sent as `due_date` for sales, `next_due_date` for dues).
   Main button (red, 52px): "Take ₹1,500" / "Renew for ₹1,500".

## Step 4. UPI QR (no gateway, no fee)
- `lib/upi.ts`: `upiLink({ pa, pn, am, tn })` → `upi://pay?pa=…&pn=…&am=1500.00&cu=INR&tn=…`, each value `encodeURIComponent`'d, amount with 2 decimals, `tn` ≤ 40 characters (e.g. "MEM-0012 Renewal").
- When mode = UPI and the gym has `upi_id`: show a large QR (`qrcode.react`, ≥ 240px, high error correction) with the gym name and the amount in big numbers. Under it, one clear line: "Check your bank app or soundbox before tapping Received." Optional field "Last 4 digits of UTR" (stored as `reference_id`). Button **Money received** (red) records the payment with method `upi`.
- Without `upi_id`: UPI still works as a plain mode (staff marks it received) and a small link "Add your UPI ID in Settings" for the owner.
- Be honest in the data: these UPI payments are staff-confirmed, not bank-verified; add `notes` "UPI confirmed by <staff name>".

## Step 5. Sending safely
- `client_uuid` is created when the counter opens for a person and reused for every retry of the same sale. The main button is disabled while sending and shows a spinner.
- Calls: renew/new plan → `POST /member-memberships/renew`; clear due → `POST /pending-payments/{invoice}/collect`; other amount without an invoice → `POST /payments` (server allocates; show its 422 if there is no due).
- Offline (or network error): go through `submitWithOutbox`; show "Saved on this phone. It will be sent when internet returns." and still show the success screen marked "Waiting to send" (no receipt link until it is sent).
- 409 `possible_duplicate`: "A sale for this member was just made." with **Open it** and **Sell again** (`force=true`). 422: show the server message in the Pay step.
- A timeout must never create a second sale: retry only with the same `client_uuid`.

## Step 6. Success and receipt
- Success screen: `SuccessTick`, "₹1,500 received", member name, new end date or remaining due. Buttons: **Send receipt on WhatsApp** (red), **Print**, **Next person** (back to step 1, keeps the recent list).
- `receiptText.ts`: short receipt text in the member's language (or `receipt_language`): gym name, member name, amount, mode, receipt number, plan and valid-till, remaining due, footer, and the public receipt link. Opens `wa.me/91<phone>?text=…`.
- Public receipt: `GET /api/receipts/{payment}?sig=…` (signed URL, valid 180 days, Laravel `URL::temporarySignedRoute`) returns only: gym name/logo/phone, receipt number, date, member first name + code, amount, mode, plan, valid till, remaining due, GST lines only if GST is enabled. Page `src/pages/ReceiptPublic.tsx` at `/r/:payment` (public route, no login) renders it cleanly and prints well (58/80 mm print CSS). Nothing else about the member or gym is exposed.
- Print: the same receipt layout via `window.print()` with print CSS; no new dependency.

## Step 7. Undo a mistake (10 minutes)
- `POST /api/payments/{id}/void` with `reason` (required): allowed for the staff member who took it within 10 minutes, or anyone with `payments.refund`. Creates the reversal through the existing refund path (refund number, ledger, balances, audit log `payment.voided`); never deletes. After 10 minutes only `payments.refund` holders can reverse (existing refund).
- Success screen shows "Wrong entry? Undo (10 min)" with `confirmSheet` + reason.

## Step 8. Tests (`CounterFlowTest`)
UPI settings validation (good and bad IDs) and owner-only; receipt signed URL works, an unsigned/expired one is 403, and the response contains no phone, address or other members; `next_due_date` updates the invoice due date; void within 10 min by the same staff works, after 10 min the same staff gets 403, a manager can still refund; void never deletes rows; the same `client_uuid` twice on renew and on collect returns one payment.

## Done when
- `php artisan test`, `npm run build` (+ i18n) and `npm run theme:lint -- --strict` pass. Paste the result lines.
- Tap counts measured at 375px in Marathi: renewal for a member opened from Today ≤ 6 taps; clear a due from Udhar ≤ 4 taps; new walk-in sale (search + plan + cash) ≤ 8 taps.
- UPI QR scans in a real UPI app with the right amount (if you cannot test with a phone, generate the link and check its format; say so).
- Double tap, refresh in the middle, and offline-then-online each produce exactly one payment (tests + one manual check).
- If the browser tool is blocked, say so plainly and list what you verified by tests and code.

## Out of scope: write under "Needs follow-up"
Bank-verified UPI (needs a payment gateway: Razorpay from Phase 02 stays for online), camera pass scan (10), automatic reminders (12), money screens redesign (13), shop/POS checkout using the counter (15).

## Before you finish
1. Paste the real result lines of the tests, the build and theme lint. Never delete or weaken a test to make it pass.
2. Append to `docs/antigravity/PROGRESS.md`, at most 12 lines: phase 09, commits, the `/counter` URL and its params, `lib/upi.ts`, receipt route, void rule, tap counts, test result, Needs follow-up, what you did NOT verify.
3. Stop. Do not start the next phase.
