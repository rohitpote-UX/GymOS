# PHASE 11: Member app: login, portal split, daily habit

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
- `git status` must be clean (Phase 00 is the only exception). `git switch -c improve/phase-11` from the previous phase's merged work.
- Read `docs/antigravity/PROGRESS.md` (short). Do not read the other phase files or the review.
- Plan in at most 10 lines, then build in small commits.

## Goal
Members can actually log in, and it becomes their daily gym companion.

## Already checked (do not redo)
- [READ] NO code path creates a user with role `member` (grep for ROLE_MEMBER finds only the model). Real members cannot log in, so the whole portal is unreachable outside staff preview.
- [SEEN] Portal Today tab (workout, diet, water, progress) is rich and good. Keep all functions. `MemberPortal.tsx` is 2,767 lines / 132 KB (~38k tokens): never read whole. Loads 5-6 endpoints at once.
- [READ] `AuthController::login` matches by phone with `->first()`; users.phone is not unique, so the wrong account may be tried. Throttle 20/min is per IP only.
- Phase 1 fixed resolveMember; Phase 10 gives the rotating pass endpoint.

## Files you may change
`AuthController.php` (login + new member login), `MemberAccessController.php` (new), migration (`users.member_id`, `pin_hash`, `must_set_pin`), `MemberController.php` (a "send app access" action only), `src/pages/MemberPortal.tsx` → `src/pages/member/*`, `Login.tsx`, `App.tsx` routes, `navigationConfig.ts` (member part), tests.

## Steps
1. Access: staff taps "Send app access" → server creates/links a member user and a one-time signed link (48 h, single use) → sent by wa.me in the member's language. Opening it → set a 4-6 digit PIN → logged in. Later: mobile + PIN, 5 wrong tries → 15 min lock per account and IP. PIN reset = staff resend. Same phone in two gyms → show gym chooser after a correct PIN. Family on one phone → profile chooser.
2. Login page: two big choices "I am a Member" / "I work at a gym". Remove prefilled `password123` and the demo buttons (they expose Super Admin) unless `import.meta.env.DEV`.
3. Login for staff: if a phone matches several users, check the password against each; add per-account throttle.
4. Split the portal: Today, Pass, Progress, Pay, More(history, PT, exercise videos, help). Load data per tab, cache for offline viewing (pass shows membership status offline).
5. Today: greeting, streak, one workout card with big "Start", set logging with large +/- and automatic rest timer, meals as 4 ticks, water +1 glass. Pass: QR, photo, days left ring, due. Pay: due, UPI QR/intent from Phase 9, receipts, "Ask to renew" button.
6. Habit: weekly target ring, monthly calendar, gentle streak (2 rest days allowed), before/after weight chart, "Invite a friend" wa.me link that creates a lead with referrer (lead.source=referral).
7. Simple privacy: consent tick for photo/health data on first login, "Download/Delete my data request" creates a support ticket.

## Done when
A new member created at the counter can log in on another phone using only WhatsApp. No file > 350 lines. A member cannot see anyone else's data (extend RolePermissionTest). Portal first load ≤ 4 requests.

## Before you finish
1. `cd backend && php artisan test` (if you touched backend) and `cd frontend && npm run build` (if you touched frontend). Paste the real result lines. If something fails, fix it or report it; never delete or weaken a test to pass.
2. Check only this phase's screens at 375px and 1280px, light and dark, in Marathi.
3. Append to `docs/antigravity/PROGRESS.md`, at most 12 lines: phase, commit, what changed, new files/services/components and how to use them, test result, Needs follow-up, what you did NOT verify.
4. Stop. Do not start the next phase.
