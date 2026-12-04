# PHASE 15: Shop, enquiries, settings, staff, support, admin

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
- `git status` must be clean (Phase 00 is the only exception). `git switch -c improve/phase-15` from the previous phase's merged work.
- Read `docs/antigravity/PROGRESS.md` (short). Do not read the other phase files or the review.
- Plan in at most 10 lines, then build in small commits.

## Already checked (do not redo)
- `Pos.tsx` 1,202, `Inventory.tsx` 1,034, `Purchases.tsx` 1,043, `Leads.tsx` 1,077 lines. WAC costing, batches, stock ledger and POS are covered by `InventoryAndPosTest` and pass: UI only.
- `AdminDashboard.tsx` 3,188 lines / 146 KB: never read whole; split only, no redesign. Admin impersonation and suspend exist: keep them.
- AI Advisor answers come from database rules with optional Gemini; keep as is.
- [READ] Leads: convert/trial/follow-up/lost all exist; phone matching of a duplicate lead vs member is not enforced.

## Files you may change
Those pages plus `Settings.tsx`, `Staff.tsx`, `Branches.tsx`, `MembershipPlans.tsx`, `SupportTickets.tsx`, `AiAdvisor.tsx`, `Billing.tsx` (style/text only), `LeadController.php` (duplicate hint only).
Work in this order and commit after each; stop at any point and report.

## Steps
1. Sell (POS): photo tiles, recent items first, cart as bottom sheet, barcode by camera (reuse Phase 10 scanner), payment via the counter Pay step.
2. Stock: "Low", "Expiring", "Dead" chips; add stock with +; everything else under ⋯.
3. Enquiries: 3 columns → 1 list with stage chips; row = name, "call today", Call/WhatsApp/Convert. Convert opens the counter flow prefilled. QR/link "Enquiry form" public page reusing check-in throttling.
4. Plans: cards with price and days; ready-made set (1/3/6/12 months, couple, student, PT) to edit.
5. Settings as a short list of rows (Gym details, UPI, GST, Language, Reminders, Modules, Printer) each opening its own small form.
6. Staff: photo, role explained by ticks ("Can take money: yes"), no permission codes. Deactivate instead of delete.
7. Admin: split AdminDashboard into tab files, lazy loaded.

## Done when
No page file > 350 lines, all strings translated, 0 alert/confirm in these files, suite + build pass.

## Before you finish
1. `cd backend && php artisan test` (if you touched backend) and `cd frontend && npm run build` (if you touched frontend). Paste the real result lines. If something fails, fix it or report it; never delete or weaken a test to pass.
2. Check only this phase's screens at 375px and 1280px, light and dark, in Marathi.
3. Append to `docs/antigravity/PROGRESS.md`, at most 12 lines: phase, commit, what changed, new files/services/components and how to use them, test result, Needs follow-up, what you did NOT verify.
4. Stop. Do not start the next phase.
