# PHASE 09: 30-second counter: Take fee, renew, UPI QR, receipt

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
10. Look and feel: follow `docs/antigravity/THEME.md` ("Iron & Signal": tokens only, one red main action per screen, green only for paid/received, `.ak-card` cards, hero card only for the key number, sentence case, `npm run theme:lint` clean for the files you touch).

## Start
- `git status` must be clean (Phase 00 is the only exception). `git switch -c improve/phase-09` from the previous phase's merged work.
- Read `docs/antigravity/PROGRESS.md` (short). Do not read the other phase files or the review.
- Plan in at most 10 lines, then build in small commits.

## Goal
One flow for all money coming in. This is the screen staff use 50 times a day.

## Already checked (do not redo)
- Today money can be taken in 4 different places with different rules (Payments, Members renew, Pending payments, Add member). Phase 4 unified the server (`MembershipSaleService`, `collectInstallment`). Never recompute money rules in the UI.
- [READ] Receipts: `lib/whatsapp.ts` builds an English-only wa.me text. No UPI QR exists anywhere. `qrcode.react` is already installed.
- [READ] Payments.tsx reads `?action=new&member_id=`. PendingPayments.tsx has its own collect modal (from line ~700).

## Files you may change
`src/features/counter/*` (new), `src/lib/whatsapp.ts`, `src/lib/upi.ts` (new), callers: Payments.tsx, PendingPayments.tsx, members/*, today/* (only to open the flow and delete their own modals), `SettingsController.php` + `Settings.tsx` (UPI id, payee name, receipt language only), `src/pages/ReceiptPublic.tsx` + `ReceiptController.php` (new, signed URL), `tests/Feature/ReceiptTest.php`.

## Steps
1. Full-screen flow, 3 steps, state survives refresh: **Who** (search/phone/recent, or scan pass) → **What** (cards: clear due ₹X, renew same plan, new plan, other) → **Pay** (amount prefilled, chips Full/Half, mode: Cash, UPI, Card). Discount behind "Give discount" and limited by role from the server.
2. UPI: gym saves `upi_id`; screen shows a large QR from `upi://pay?pa&pn&am&cu=INR&tn` (encodeURIComponent each) for the exact amount. Staff taps "Money received" and may type the last 4 digits of the UTR. Say plainly on screen: "Check your bank app/soundbox before tapping". It is recorded as staff-confirmed UPI, never "verified". On a member's own phone show an "Open UPI app" link.
3. Balance left → ask "When will they pay?" chips: 3 days, 7 days, 15 days, date.
4. Success: tick + amount + new expiry. Buttons: Send receipt on WhatsApp, Print (58/80 mm CSS), Next customer. Receipt text in the member's language + link to a public, signed, read-only receipt (GST lines only if enabled). Nothing except that receipt is visible.
5. client_uuid created when the flow opens; button disabled while sending; offline → outbox with an obvious "Saved, will sync" state. A timeout must not create a second sale.
6. Undo: within 10 min, owner/manager or the same staff member, "Cancel this entry" creates a reversal with reason (never deletes).

## Done when
Renewal for a known member: ≤ 6 taps. Double tap, refresh, offline and retry never produce two receipts (write tests). Works one-handed at 360px in Marathi.

## Before you finish
1. `cd backend && php artisan test` (if you touched backend) and `cd frontend && npm run build` (if you touched frontend). Paste the real result lines. If something fails, fix it or report it; never delete or weaken a test to pass.
2. Check only this phase's screens at 375px and 1280px, light and dark, in Marathi.
3. Append to `docs/antigravity/PROGRESS.md`, at most 12 lines: phase, commit, what changed, new files/services/components and how to use them, test result, Needs follow-up, what you did NOT verify.
4. Stop. Do not start the next phase.
