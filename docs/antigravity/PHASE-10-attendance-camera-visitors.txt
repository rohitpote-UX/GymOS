# PHASE 10: Attendance: phone-camera check-in, kiosk, staff attendance, visitor pass

You are working on **Gym Business OS**, a multi-gym management app for Indian gyms. Laravel 12 API in `backend/`, React 19 + TypeScript + Vite 6 + Tailwind 4 PWA in `frontend/`. Languages: English, Hindi, Marathi. Users include people with little schooling, on cheap Android phones. Windows machine; PHP 8.2, Node 24.

## Keep it simple
Check-in happens hundreds of times a day. One screen, one big search box, one camera button, a big green/amber/red result that disappears by itself. No dashboards inside the check-in screen, no extra options on the main path. The calm look of Today and Members is the reference.

## Rules for this phase
1. Your memory is small (100k tokens). Read only the files named here. Before opening a file check its line count; over 400 lines, grep first and read ranges. **`Attendance.tsx` (1,487 lines) and `SelfCheckIn.tsx` (1,116) must never be opened whole**: use the section maps below. Never open package-lock.json, node_modules, dist, `src/locales/*.json` (use `node scripts/i18n.mjs`) or seeders in full.
2. Work ONLY on this phase and ONLY in "Files you may change". If another file must change, write it under "Needs follow-up" in your report instead. Exception: a one-line import or route needed to make your new file work.
3. Do not remove any existing feature, route or API field. The QR poster generator, QR security settings, activity log, visitor passes and public check-in page all keep working.
4. "Already checked" facts were verified on 6 Dec 2026 on the Phase 09 branch (commit 99c2809): do not repeat that investigation. [PROVEN] = measured by running code. [SEEN] = seen in the running app. [READ] = read in the code. Line numbers marked ~ may have moved: grep for the named code.
5. Tenant safety: every query through the gym scope; public endpoints use `CurrentGym::run`; never take gym_id from the client; respect permissions (`attendance.view`, `attendance.record`, `attendance.manage`).
6. Every new visible text goes through t() with en, hi and mr (`node scripts/i18n.mjs add …`). Plain spoken words.
7. Look and feel: follow `docs/antigravity/THEME.md`: kit components, tokens only, one red main action per screen, green only for "allowed / paid", `npm run theme:lint -- --strict` clean for the files you touch.
8. Dependency: you MAY add `jsqr` (small, no sub-dependencies) and load it ONLY on the scanner screen with dynamic `import()`. Nothing else. No console errors.
9. Never ask for, print or store real keys or passwords.

## Start
- `git status` must be clean. On `main`, `frontend/src/features/counter/CounterPage.tsx` must exist (Phase 09 merged). If not, stop and say "Phase 09 is not merged".
- `git switch main` and `git switch -c improve/phase-10`.
- Read `docs/antigravity/PROGRESS.md` (short) and `docs/antigravity/THEME.md`.
- Plan in at most 10 lines, then build in small commits (one per step).

## Goal
Front desk checks a member in within 3 seconds, by name or by scanning the member's pass with the phone camera (no USB scanner needed). A tablet at the door can run as a self check-in kiosk. Staff mark their own attendance with the same gate QR. A screenshot of an old pass can no longer be reused by someone else.

## Already checked (do not redo)
Attendance page [READ] (`src/pages/Attendance.tsx`, one component `export default function Attendance()` ~93):
- Loads `/attendance` + `/attendance/today-stats` (~160), QR codes `/attendance/qr-codes` (~175) and activity (~199); member search `/members?search=` (~226); scan → `POST /attendance/qr-check-in` (~242); manual check-in via `submitWithOutbox('/attendance/check-in')` (~273); check-out `POST /attendance/{id}/check-out` (~311); QR create/regenerate/toggle/update (~324-374); 1 `confirm` (~343) and 2 `alert`s (~393, ~403, location).
- JSX map: header + tabs ~436-487; Tab 1 desk ~488-795 (counters ~493, scanner input box ~554 (USB/keyboard only, label "USB / Scanner Ready" is static text), manual search ~590, today's log ~644, mobile cards ~675, desktop table ~728); Tab 2 QR posters ~796-1202 (branch filter ~801, workbench ~846, QR + actions ~870-1019, security ~1020, activity ~1127); printable poster modal ~1203-1411 (**do not change: it prints well**); verification result modal ~1412-1487.
- There is NO camera scanner anywhere in the app (no `getUserMedia`, no `BarcodeDetector`).
Public check-in [READ] (`src/pages/SelfCheckIn.tsx`): loads `/self-check-in/resolve/{gymSlug}/{branchCode}` or `/info/{token}` (~178); member verify (~226, ~259) and confirm (~295); visitor order (~357) and verify payment (~422). JSX: header + language switch ~457-521, loading ~524, staff-scannable QR ~581, context bar ~693, two big mode cards ~718, member flow ~774-976, visitor flow ~977-1107.
Visitor passes [READ] (`src/pages/VisitorPasses.tsx`, 629 lines): list `GET /visitor-passes` (~119), walk-in `POST /visitor-passes/manual-register` (~149), 2 `alert`s (~143, ~164).
Member pass QR [READ]: `MemberPortal.tsx` shows `QRCodeSVG value={memberPassQrData}` (~1894, ~2607): a STATIC payload (member code, JSON or `MEM:` form). `SelfCheckInController::scanMemberPass` (~674) accepts JSON `{code}` or `MEM:<code>`, so a screenshot works forever for anyone.
Server [READ]:
- Phase 03 made all check-in paths use `isValidOn()` (last day allowed, frozen/expired refused with `reason`), staff `override: true` + `reason_note` with audit `attendance.override`, safe public lookup (10-digit phone or exact member code, masked responses, throttles).
- `attendance_logs` has `person_type` (member, visitor, staff), nullable `member_id`, `method` (string 30: front_desk, qr_scan, qr_self_check_in, turnstile_qr, …), `verified_by_user_id`; there is no `user_id` column for staff attendance and no staff check-in API or UI.
- [READ] `VisitorPassService` ~30 still uses `branch.one_day_pass_gst_rate ?? settings.tax_rate ?? 18`, ignoring the Phase 04B rule (GST only when `gst_enabled`). Fix it here (visitor passes are in scope).

## Files you may change
Frontend: `src/pages/Attendance.tsx` → thin wrapper; new folder `src/pages/attendance/` (`AttendancePage.tsx`, `CheckInDesk.tsx`, `CheckInResult.tsx`, `TodayLog.tsx`, `QrPosters.tsx` (moved as-is), `PosterPrint.tsx` (moved as-is), `KioskPage.tsx`, `StaffAttendance.tsx`, `hooks/useCheckIn.ts`); new `src/features/scanner/` (`CameraScanner.tsx`, `useQrScanner.ts`); `src/pages/SelfCheckIn.tsx` (split into `src/pages/checkin/` only if needed to stay under 400 lines per file; keep the URLs); `src/pages/VisitorPasses.tsx` (alerts → toast, kit styling); the pass QR in `MemberPortal.tsx` (only the `memberPassQrData` source and a refresh timer; read by grep, do not restructure the file); `src/App.tsx` (routes); `src/features/counter/StepWho.tsx` (only to enable "Scan pass" with the new scanner); locale keys via the script.
Backend: `AttendanceController.php`, `SelfCheckInController.php` (scanMemberPass + new staff endpoint only), `MemberPortalController.php` (new `pass` action only), `VisitorPassService.php` (GST rule only), new migration (`attendance_logs.user_id`), routes, `tests/Feature/AttendanceScanTest.php` (new).

## Step 1. Mechanical split (no behaviour change)
Move Attendance into `src/pages/attendance/` by the section map. The QR poster tab and the print modal move unchanged. No file over 400 lines. Build passes; the page behaves exactly as before. Commit "refactor(attendance): split page, no behaviour change".

## Step 2. Rotating member pass (no more screenshots)
- `GET /api/member-portal/pass` (member role, own pass; owner/manager preview with `member_id`): returns `{ token, expires_at, member: {first_name, member_code, photo_url}, valid_today, days_left }`. `token` = `"GP1." + base64url(member_id.gym_id.exp) + "." + HMAC-SHA256(…, APP_KEY)` with a 60-second life.
- Member portal pass QR shows `token` and refreshes every 50 s (pauses when the tab is hidden). Offline: show the last token greyed with "Show this to the front desk" and the member code in big letters.
- `scanMemberPass` and `qrCheckIn` accept: a valid unexpired `GP1.` token (preferred), or the old static payloads. Old payloads are still accepted but the response sets `"needs_photo_check": true` so the desk shows the member's photo large and asks "Is this the person?". Expired or tampered tokens → 422 "Pass expired: ask the member to refresh the app".

## Step 3. Camera scanner (`src/features/scanner/`)
- `useQrScanner`: uses `BarcodeDetector` (`formats: ['qr_code']`) when available, otherwise lazy-loads `jsqr` and decodes frames from a hidden canvas (max 8 fps, scaled to 640px wide). Back camera by default, torch button when the track supports it, stops the camera when the component unmounts or the tab is hidden.
- `CameraScanner` (full-screen sheet on phones, panel on desktop): live preview with a square guide, "Point at the member's pass", a manual "Type code" link, clear messages when permission is denied or the page is not HTTPS/localhost ("Camera needs a secure link. Ask the owner to open the app with https").
- Same scan → same result within 3 s is ignored (no double check-in from one QR held in front of the camera).
- The existing USB/keyboard scanner input keeps working.

## Step 4. Check-in desk (one screen)
- Top: big `SearchBox` (name, 4+ phone digits, member code), and a red **Scan pass** button (52px). Below: "Inside now 23 · Today 96" and today's log (`ListRow`: time, name, method icon, check-out button).
- Tap a search result or scan → `CheckInResult` full-width card for 2.5 s, then back to search:
  - green "Welcome, Rahul · 12 days left" (`SuccessTick`, short vibration)
  - amber "Welcome, Rahul · Last day today" / "₹1,500 due" with a small **Take fee** button → `/counter?member_id=…`
  - red "Membership expired on 3 Dec" with **Renew** → `/counter?member_id=…&mode=renew` and a small **Allow once** (asks for a reason, uses the Phase 03 override; only for `attendance.record`)
  - "Already inside since 7:10" → **Check out** button
  - photo shown large when `needs_photo_check`
- Optional sound (short beep) with a mute toggle remembered on the device.
- Replace the 3 alerts/confirm with `toast`/`confirmSheet`.

## Step 5. Kiosk mode (`/attendance/kiosk`)
- For a tablet at the door, logged in as front desk. Full screen, no menus: front camera scanner + a large number pad ("Type your mobile number"), then the same result card, big text. Uses the existing staff check-in endpoints with method `kiosk`.
- Exit needs a 4-digit PIN set by the owner in the kiosk screen itself (stored hashed in gym settings `kiosk_pin_hash`); 5 wrong tries lock exit for 5 minutes.
- Keeps the screen awake where the Wake Lock API exists; auto-returns to the start after 10 s of no activity.

## Step 6. Staff attendance (simple)
- Migration: `attendance_logs.user_id` (nullable, FK users). Staff rows use `person_type = 'staff'`, `user_id`, `member_id` null.
- `POST /api/attendance/staff/punch` (any logged-in staff, own record only): first punch of the day = in, second = out, more → updates the out time. Optional `qr_token` from the gate QR (the same branch QR poster) is checked against the user's branch; without it the punch is marked `method = 'app'`.
- `GET /api/attendance/staff/today` (owner/manager): list of staff with in/out time; `GET /api/attendance/staff/month?user_id=` → days present, late days (after the branch's open time + 15 min if set, otherwise not computed).
- UI: a "My attendance" card for staff on the desk screen (Punch in / Punch out, today's times), and a "Staff today" tab for owner/manager in Attendance. Members' counts and reports must NOT include staff rows (filter by `person_type = 'member'`).
- The public self check-in page: if the person is a logged-in staff member on that phone, show "Punch in as staff" instead of the member flow.

## Step 7. Visitor pass and public page polish
- `VisitorPassService`: GST only when the gym's `gst_enabled` is true (rate from settings, as Phase 04B); otherwise price = base price. Existing passes are not changed.
- `VisitorPasses.tsx`: alerts → toast; walk-in form = name, phone, payment mode (Cash/UPI with the Phase 09 UPI QR when the gym has a UPI ID).
- `SelfCheckIn.tsx`: remember the member's phone on that device (localStorage, after a successful check-in, with "Not you?" link); one big button per step; translated texts; no change to its URLs or API calls.

## Step 8. Tests (`AttendanceScanTest`)
Pass token: valid within 60 s, expired after, tampered rejected, other gym's token rejected; old static payload accepted with `needs_photo_check`; same member scanned twice in 3 s via API creates one row; staff punch in/out/update and member reports exclude staff; kiosk PIN lock after 5 tries; visitor price without GST when `gst_enabled` is false and with GST when true; offline check-in queued then synced once (outbox `client_uuid`).

## Done when
- `php artisan test`, `npm run build` (+ i18n) and `npm run theme:lint -- --strict` pass. Paste the result lines.
- On a real Android phone if you can (otherwise say so): camera scan of a member pass → result in < 3 s; kiosk exit needs the PIN.
- At 375px in Marathi: check-in by search ≤ 2 taps after typing; the result card is readable at arm's length.
- No file in `src/pages/attendance/` over 400 lines.
- If the browser tool is blocked, say so plainly and list what you verified by tests and code.

## Out of scope: write under "Needs follow-up"
Biometric/turnstile hardware, face recognition, member app redesign beyond the pass QR (11), attendance reports redesign (13), payroll from staff attendance.

## Before you finish
1. Paste the real result lines of the tests, the build and theme lint. Never delete or weaken a test to make it pass.
2. Append to `docs/antigravity/PROGRESS.md`, at most 12 lines: phase 10, commits, pass token format and endpoint, scanner files, kiosk URL and PIN rule, staff punch endpoints, test result, Needs follow-up, what you did NOT verify.
3. Stop. Do not start the next phase.
