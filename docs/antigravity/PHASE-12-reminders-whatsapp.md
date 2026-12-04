# PHASE 12: Automatic reminders that bring money (free WhatsApp first)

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
- `git status` must be clean (Phase 00 is the only exception). `git switch -c improve/phase-12` from the previous phase's merged work.
- Read `docs/antigravity/PROGRESS.md` (short). Do not read the other phase files or the review.
- Plan in at most 10 lines, then build in small commits.

## Already checked (do not redo)
- [READ] `WhatsAppService` marks messages "sent" and "delivered" when no API key exists (fake success). One global token for all gyms. It sends free-form text, which Meta only allows inside a 24 h customer window, so business-started reminders need approved templates. No retry queue. `FinanceService::sendPaymentReminder` stores status "sent" without sending.
- [READ] `WhatsAppAutomation.tsx` has 0 t() calls; nothing is automatic today. Template variable substitution "{{$key}}" in PHP does produce "{key}", so it works: do not "fix" it.
- Phase 3 builds the worklist nightly; Phase 2 secured the webhook.

## Files you may change
`WhatsAppService.php`, `WhatsAppController.php`, `FinanceService::sendPaymentReminder` only, `ActionCenterController.php`, `app/Jobs/*`, `app/Console/Commands/QueueReminders.php`, migrations, `WhatsAppAutomation.tsx`, `ActionCenter.tsx`, `src/lib/whatsapp.ts`, `features/reminders/*`, tests.

## Steps
1. Honest statuses: draft → opened (wa.me tapped) → confirmed_by_staff | queued → sent → delivered/read/failed (API only). Migrate old simulated rows (provider id WA-SIM-%) to `simulated` and exclude from counts.
2. Free mode (default): **Reminder run**. Screen shows "18 people to message". Big button opens WhatsApp for person 1 with ready text; on return, asks Sent? → next. One thumb, 18 people in ~3 min. Remembers progress; max 1 message per person per 3 days; skip people who paid.
3. Schedule rules with on/off switches in plain words: 7/3/1 days before end, on end day, 3/7/15 days after (win-back), due date −1/0/+3/+7, absent 7 days, birthday, new member day 3. Quiet hours 9 am-8 pm. "Do not message" flag per member.
4. API mode (optional): per-gym encrypted token/phone id in settings; only approved template names with parameters; queued job, retry 3×, rate limited; no keys → mode hidden.
5. Templates in en/hi/mr, short, polite; live preview with a sample name; one-tap reset. Include pay link/UPI text if UPI id is set.
6. Action Center becomes the same list with filters and "Done / Later / Wrong number"; each result is stored. Show "₹ recovered after reminders this month" (payments within 7 days of a reminder; label it as that).

## Done when
No path reports "sent" without an API success or staff confirmation. Reminder run tested at 360px in Marathi. Tests: quiet hours, 3-day cap, paid member skipped, two gyms isolated.

## Before you finish
1. `cd backend && php artisan test` (if you touched backend) and `cd frontend && npm run build` (if you touched frontend). Paste the real result lines. If something fails, fix it or report it; never delete or weaken a test to pass.
2. Check only this phase's screens at 375px and 1280px, light and dark, in Marathi.
3. Append to `docs/antigravity/PROGRESS.md`, at most 12 lines: phase, commit, what changed, new files/services/components and how to use them, test result, Needs follow-up, what you did NOT verify.
4. Stop. Do not start the next phase.
