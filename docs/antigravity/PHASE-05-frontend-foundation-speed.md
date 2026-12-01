# PHASE 05: Fast app shell for cheap phones and weak internet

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
- `git status` must be clean (Phase 00 is the only exception). `git switch -c improve/phase-05` from the previous phase's merged work.
- Read `docs/antigravity/PROGRESS.md` (short). Do not read the other phase files or the review.
- Plan in at most 10 lines, then build in small commits.

## Goal
First open under 3 s on a ₹8,000 Android with slow 4G. Same features.

## Already checked (do not redo)
- [PROVEN] Current build: ONE JS file 1,707 KB (361 KB gzip), CSS 155 KB (20 KB gzip). All 35 pages and all three languages (38+65+66 KB) load at login.
- [READ] `src/sw.ts` only precaches; no navigation fallback, so a refresh on /members while offline fails. The manifest has no icons and `/icon-192.png`, `/icon-512.png` do not exist, so the app cannot be installed properly. `index.html` sets `user-scalable=no` (blocks zoom for older users). Google Fonts are requested from the network and block text.
- [READ] `lib/outbox.ts` is used only by Attendance.tsx, is NOT scoped per gym/user (README claims it is), and replays with whoever is logged in later. `errorMessage()` says "Changes will be saved offline" even when they are not.
- [PROVEN] 43 of 374 used translation keys do not exist in any language (list below). hi and mr contain all 888 en keys.
- Alerts: 54 uses of alert/confirm/prompt across 17 pages (replaced page by page later; only the tool is built here).

## Files you may change
`src/App.tsx`, `src/main.tsx`, `src/i18n.ts`, `src/sw.ts`, `src/lib/outbox.ts`, `src/api/client.ts`, `vite.config.ts`, `index.html`, `public/*` (icons), `src/components/ErrorBoundary.tsx`, `PageSkeleton.tsx`, `feedback/*` (new), `src/locales/*.json` ONLY through the script, `frontend/scripts/i18n.mjs` (new), `package.json`. Do not edit pages.

## Steps
1. `React.lazy` every page with Suspense + skeleton; group chunks by role (member, trainer, owner, admin). Prefetch likely next pages on idle.
2. i18n: load only the active language with dynamic import; keep Devanagari fallback. Default language from the device; if it is hi or mr use it.
3. `scripts/i18n.mjs`: `add <key> <en> <hi> <mr>`, `check` (parity + used-but-missing, exit 1). Run check in `npm run build`. Use it to add the 43 missing keys with simple spoken Hindi/Marathi: common.theme common.menu common.retry common.udhar common.member common.days common.saving; attendance.{tab_daily,tab_self_qr,qr_self,morning_eve,scan_member_pass,usb_camera,scan_input_placeholder,btn_check_in,scan_tip,manual_lookup,search_placeholder,manual_tip,today_log,log_subtitle,no_checkins,branch_qrs,branch_qrs_subtitle}; leads.follow_up; dashboard.{col_branch,col_supplements,col_expenses,col_profit,this_month,last_30_days}; payments.{amount_to_collect,discount,no_plan_option}; pos.{col_order_no,col_customer,col_total,col_paid,col_balance_due}; inventory.{profitability,purchases,supplier,add_stock}.
4. NEVER open a locale file in full: hi/mr are ~65 KB each. Use the script.
5. PWA: PNG icons 192, 512, maskable; manifest start_url/scope/lang; NavigationRoute to index.html; runtime cache for GET lists (NetworkFirst, 5 s, no money POSTs); "New version, tap to update" bar instead of silent skipWaiting reload.
6. Outbox: key by `gymId:userId`; each item stores gym/user and is sent only in the same session; show count and a retry/discard list; offline error text depends on whether the item was really queued. Allow only attendance, member add, and fee collection.
7. Remove `user-scalable=no, maximum-scale`. Keep inputs at 16px so iOS does not zoom.
8. `feedback/`: `toast.success/error/undo()` and `confirmSheet()` (bottom sheet, big buttons, Promise API), mounted once in main.tsx.
9. ErrorBoundary per route: friendly message, Retry, Go home.

## Done when
Login route JS ≤ 130 KB gzip, dashboard total ≤ 190 KB gzip (report before/after). Offline refresh on /members shows the app. Lighthouse PWA installable. `npm run build` green.

## Before you finish
1. `cd backend && php artisan test` (if you touched backend) and `cd frontend && npm run build` (if you touched frontend). Paste the real result lines. If something fails, fix it or report it; never delete or weaken a test to pass.
2. Check only this phase's screens at 375px and 1280px, light and dark, in Marathi.
3. Append to `docs/antigravity/PROGRESS.md`, at most 12 lines: phase, commit, what changed, new files/services/components and how to use them, test result, Needs follow-up, what you did NOT verify.
4. Stop. Do not start the next phase.
