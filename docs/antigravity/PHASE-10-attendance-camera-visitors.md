# PHASE 10: Attendance: phone camera scanner, kiosk, visitor pass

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
- `git status` must be clean (Phase 00 is the only exception). `git switch -c improve/phase-10` from the previous phase's merged work.
- Read `docs/antigravity/PROGRESS.md` (short). Do not read the other phase files or the review.
- Plan in at most 10 lines, then build in small commits.

## Already checked (do not redo)
- `Attendance.tsx` is 1,484 lines (78 KB): read by ranges. `SelfCheckIn.tsx` 1,117 lines has no t() calls; `VisitorPasses.tsx` 629 lines has none.
- [READ] There is NO camera scanner in the app (no getUserMedia/BarcodeDetector). Reception must own a USB laser scanner or type. The label "USB / Scanner Ready" is static text.
- [READ] attendance uses outbox already. Member pass QR is plain `{"id","code"}` or `MEM:`: a screenshot works forever, so anyone can reuse it.
- Phases 2-3 fixed visitor payment, public lookup, last-day and override rules. The poster print view is fine: do not touch lines ~1300-1400.
- Requirement from the owner's Req.txt: gate QR must also serve STAFF attendance. [READ] attendance_logs has person_type (member/visitor) and no staff check-in UI exists.

## Files you may change
`src/pages/Attendance.tsx` → `src/pages/attendance/*`, `SelfCheckIn.tsx` → `src/pages/checkin/*`, `VisitorPasses.tsx`, `AttendanceController.php`, `SelfCheckInController.php`, `MemberPortalController.php` (new pass endpoint only), migration for staff attendance, `tests/Feature/AttendanceScanTest.php`.

## Steps
1. Split files mechanically, commit.
2. Check-in page: one screen, big search (name/phone) with instant results + camera button. Tap a person → green full-screen "Welcome Rahul, 12 days left" (2 s, auto back), amber if due/ending, red if expired with "Renew now". Optional sound + vibration.
3. Camera: BarcodeDetector if present, otherwise lazy-load a small decoder (e.g. jsQR) only on that screen; torch button; works from HTTPS/localhost; a clear message if permission is denied. USB scanner input keeps working.
4. Pass QR rotates: server-signed token with 60 s life from `GET /member-portal/pass`. Old static codes work only when staff confirm identity (show the photo large).
5. Kiosk mode `/attendance/kiosk`: front camera or number pad, no menus, PIN to exit.
6. Staff attendance: staff scan the same gate QR while logged in → in/out; owner sees today's staff list and monthly days on Trainers/Staff (read-only).
7. Public check-in page: 3 steps max, translated, remembers phone on that device, one button. Visitor pass: name + phone, price, pay at counter (or online if enabled).
8. Location check message is simple; only asked if the QR requires it.

## Done when
Member check-in by camera < 3 s on Android Chrome; expired/last-day/frozen/duplicate/override paths tested; offline check-in queues and syncs once.

## Before you finish
1. `cd backend && php artisan test` (if you touched backend) and `cd frontend && npm run build` (if you touched frontend). Paste the real result lines. If something fails, fix it or report it; never delete or weaken a test to pass.
2. Check only this phase's screens at 375px and 1280px, light and dark, in Marathi.
3. Append to `docs/antigravity/PROGRESS.md`, at most 12 lines: phase, commit, what changed, new files/services/components and how to use them, test result, Needs follow-up, what you did NOT verify.
4. Stop. Do not start the next phase.
