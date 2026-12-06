# PHASE 11: Member app: WhatsApp access link, PIN login, simple portal, daily habit

You are working on **Gym Business OS**, a multi-gym management app for Indian gyms. Laravel 12 API in `backend/`, React 19 + TypeScript + Vite 6 + Tailwind 4 PWA in `frontend/`. Languages: English, Hindi, Marathi. Users include people with little schooling, on cheap Android phones. Windows machine; PHP 8.2, Node 24.

## Keep it simple
A member opens the app for 20 seconds before a workout: see "today's workout", tap Start, show the pass at the desk, see "fee due". Five bottom tabs, one big main action per screen, plain words, big numbers. No dashboards, no settings maze, no English-only screens. The calm look of the staff Today and Members screens is the reference. Do NOT add new features beyond the steps below.

## Rules for this phase
1. Your memory is small (100k tokens). Read only the files named here. Before opening a file check its line count; over 400 lines, grep first and read ranges. **`MemberPortal.tsx` (2,789 lines) and `MemberPortalController.php` (1,303 lines) must never be opened whole**: use the section maps below. Never open package-lock.json, composer.lock, vendor, node_modules, dist, `src/locales/*.json` (use `node scripts/i18n.mjs`) or seeders in full.
2. Work ONLY on this phase and ONLY in "Files you may change". If another file must change, write it under "Needs follow-up" in your report instead. Exception: a one-line import or route needed to make your new file work.
3. Do not remove any existing feature, route or API field. Every portal function (workout stepper with rest timer, measurements, exercise videos, QR pass, renewal request, online invoice pay, receipts, water, meals, goals, PT sessions) keeps working; it only moves into smaller files.
4. "Already checked" facts were verified on 6 Dec 2026 on `main` after the Phase 10 merge (commit cd2e8f9): do not repeat that investigation. [PROVEN] = measured by running code. [SEEN] = seen in the running app. [READ] = read in the code. Line numbers marked ~ may have moved: grep for the named code.
5. Tenant safety: every query through the gym scope; public endpoints (access link, member login) use `CurrentGym::run`; never take gym_id from the client; a member user may only ever see its own linked member (never via `member_id`).
6. Migrations are additive, work on SQLite and MySQL 8, and have a down(). Never run `migrate:fresh` or seeders on the developer's database; tests use in-memory SQLite.
7. Every new visible text goes through t() with en, hi and mr (`node scripts/i18n.mjs add …` or `add-batch`). Plain spoken words ("Fee due", "Show this at the desk", "Start workout").
8. Look and feel: follow `docs/antigravity/THEME.md`: kit components from `src/components/ui`, tokens only, one red main action per screen, green only for "paid / allowed", `npm run theme:lint -- --strict` clean for the files you touch.
9. No new dependency. No console errors. Keep it light: the member bundle must not pull staff pages.
10. Never ask for, print or store real keys or passwords. PINs and link tokens are stored only as hashes.

## Start
- `git status` must be clean. On `main`, `frontend/src/pages/attendance/AttendancePage.tsx` and `frontend/src/features/pass/useMemberPass.ts` must exist (Phase 10 merged). If not, stop and say "Phase 10 is not merged".
- `git switch main` and `git switch -c improve/phase-11`.
- Read `docs/antigravity/PROGRESS.md` (short) and `docs/antigravity/THEME.md`.
- Plan in at most 10 lines, then build in small commits (one per step).

## Goal
A member added at the counter gets a WhatsApp message, taps the link on their own phone, sets a 4-digit PIN, and is in their gym app. Next time: mobile + PIN. The app is their daily companion: today's workout, pass, fee due, progress.

## Already checked (do not redo)
Member accounts [READ]:
- NO code path creates a `users` row with role `member` (grep `ROLE_MEMBER` finds only checks: `EnsureStaff`, `SupportTicketController`, `StaffController`, `StaffAttendanceController`). Real members cannot log in today; the portal is only reachable by staff preview at `/portal`.
- `users` table (`0001_01_01_000001_create_users_and_branches_table.php`): `email` is `string()->unique()` and NOT nullable; `phone` nullable + index (not unique); `role` enum already includes `member`. `User::$fillable` has no member link. A member user therefore needs a generated unique placeholder email (for example `m{member_id}.g{gym_id}@member.local`, never shown to anyone) unless you make email nullable (do NOT: changing a unique column is risky on SQLite).
- `MemberPortalController::resolveMember` (~40-105): for role `member` it matches `Member` by `user.phone` in the same gym (exactly 1 match) then by email; 2+ matches → 404 "not linked". Trainers need `member_id` of an assigned member; owner/manager may pass `member_id` or preview the first member. Change the member branch to use the new `users.member_id` first (fallback to the old phone match only when `member_id` is null).
- Portal endpoints all exist under `/api/member-portal/*` (routes ~160-181): `profile`, `pass` (Phase 10 rotating token), `exercise-library`, `attendance`, `payments`, invoices `create-order` / `verify-payment`, `workouts`, `fitness-today`, `water-log`, `goals` (GET/POST), `summary-30-days`, `workout-session/log-set`, `workout-session/complete`, `meal-log/toggle`, `my-progress`, `record-progress`, `pt-sessions`, `progress`, `renew-request`, PUT `profile`.
Login [READ]:
- `AuthController::login` (~139-185): finds ONE user by `email` OR last-10-digit `phone` with `->first()`, then checks the password. With two users on one phone (owner + member, or two gyms) the wrong account may be tried and the right one never. Route `POST /api/login` throttle `20,1` per IP only (routes ~58). Token: Sanctum `createToken('gym-pwa', ['*'], 14 h or 90 days if remember)`. `presentUser()` builds the user JSON (~250+).
- `Login.tsx` (370 lines): password state prefilled `'password123'` (~16); `fillDemo()` (~71) and a "Demo Quick Login" block (~194-235) with 4 buttons including **Super Admin** (`admin@gymbusinessos.com`). Visible in production. `AuthContext.login(loginId, password, remember)` posts `/login` (~228).
- `App.tsx`: when `user.role === 'member'` (~174) routes are `/portal` + `*` → `/portal`, inside the layout shell.
Portal page [READ] (`src/pages/MemberPortal.tsx`, one component):
- On load fires 5 requests at once in `fetchPortalData` (~362): `profile`, `attendance`, `payments`, `fitness-today`, `my-progress`; plus `/membership-plans` in `fetchPlans` (~414) and more in a second `useEffect` (~423). Handlers: water ~429, meal toggle ~450, log set ~482, complete workout ~514, save progress ~538, renewal ~564, pay invoice online ~583.
- JSX map: tab bar ~855-930 (tabs `today | diet | progress | attendance | pass | payments`); Today ~933-1518; Diet ~1519-1644; Progress ~1645-1756; Attendance ~1757-1826; Pass ~1827-1925; Payments ~1926-2108; Modal 1 workout stepper with rest timer ~2110-2353; Modal 2 self measurements ~2355-2479; Modal 3 exercise video ~2481-2583; Modal 4 big QR ~2585-2612; Modal 5 renewal request ~2614-2677; Modal 6 invoice/receipt ~2679-end.
- Phase 10: pass QR value comes from `useMemberPass(profile?.id, profile?.member_code)` (`src/features/pass/useMemberPass.ts`, ~717) — keep using it.
- Older styling (slate/emerald classes, tiny `text-[10px]` text) is still in this file; the rebuilt files must use the kit and pass theme lint.
Helpers you can reuse [READ]: `lib/whatsapp.ts` (`cleanPhone`, `openWhatsApp(phone, message)`), `lib/upi.ts` (`upiLink({pa, pn, am, tn})`), gym UPI settings from Phase 09 (`upi_id`, `upi_payee_name` in gym settings), `features/counter` success screen, `confirmSheet`/`toast` from `components/feedback/feedbackStore`, `submitWithOutbox` from `lib/outbox`.
Staff side [READ]: member profile is `src/pages/members/MemberProfile.tsx` (260 lines; header buttons ~166-195: Take fee, etc.). `Lead` model `$fillable` has `source` and `notes` but no referrer column. Support tickets: `apiResource('support-tickets')` (~184) already accepts member users (`SupportTicketController` handles `ROLE_MEMBER`).

## Files you may change
Backend: new migration (`users.member_id` nullable FK + index, `users.pin_hash` nullable, `users.must_set_pin` bool default false, `members.app_consent_at` nullable timestamp, new table `member_access_links` (id, gym_id, member_id, user_id, token_hash unique, expires_at, used_at, created_by_user_id, timestamps)); `app/Models/User.php` (fillable/hidden/casts for the new columns, `member()` relation only); new `app/Http/Controllers/Api/MemberAccessController.php`; `AuthController.php` (staff login fix + throttle only); `MemberPortalController.php` (`resolveMember` member branch, new `bootstrap`, `inviteFriend`, `consent`, `dataRequest` actions only); `routes/api.php`; tests `tests/Feature/MemberAccessTest.php` (new) and `tests/Feature/RolePermissionTest.php` (add cases only).
Frontend: `src/pages/Login.tsx`; new `src/pages/MemberLogin.tsx` (or `src/pages/member/MemberLogin.tsx`); `src/pages/MemberPortal.tsx` → thin wrapper re-exporting `src/pages/member/MemberApp.tsx`; new folder `src/pages/member/` (tabs, modals, hooks, see Step 4); `src/pages/members/MemberProfile.tsx` (one "App access" button + sheet only); `src/App.tsx` (routes); `src/context/AuthContext.tsx` (one new `loginWithToken(token, user)` helper only, if needed); locale keys via the script.

## Step 1. Database + access link (backend)
- Migration as listed above. `User::member()` belongsTo `Member` via `member_id`.
- `POST /api/members/{id}/app-access` (staff, permission `members.manage`): find or create the member user (`role=member`, same `gym_id`, `primary_branch_id` = member's branch, `name`, `phone` = member phone, placeholder unique email, random unguessable password hash, `member_id` set, `must_set_pin=true`, `language` = the language chosen in the staff sheet (default: gym default language; `members` has no language column)). Create a link token: 32 random bytes base64url, store only `hash('sha256', token)`, 48 h life, single use; older unused links for that member are expired. Return `{ url, expires_at, message }` where `url = APP_URL + '/m/' + token` and `message` is the WhatsApp text in the member's language (gym name, first name, link, "Set a 4-digit PIN"). Audit `member.app_access_sent`. Never return the token again later.
- `GET /api/member-access/{token}` (public, throttle 20/min per IP): valid → `{ gym_name, first_name, needs_pin: true }`; used/expired/unknown → 410 with a plain message "This link has expired. Ask the gym to send a new one."
- `POST /api/member-access/{token}` with `{ pin, pin_confirmation }` (4-6 digits; reject 0000, 1234, 1111-style): sets `pin_hash` (bcrypt), `must_set_pin=false`, marks the link used, returns a Sanctum token + `presentUser()` exactly like login (90-day token). Runs inside `CurrentGym::run($link->gym, …)`.
- PIN reset = staff sends a new link (same endpoint). No SMS/OTP.

## Step 2. Member login + staff login fix (backend)
- `POST /api/member-login` `{ phone, pin }` (throttle 10/min per IP): find all `role=member` users whose `phone` matches the last 10 digits and that have a `pin_hash`; check the PIN against each (`Hash::check`); collect the matches whose gym is not blocked.
  - 0 matches → generic "Mobile number or PIN is wrong" (same message for unknown phone).
  - 1 match → token + user.
  - 2+ matches (same phone in two gyms, or family members sharing a phone with the same PIN) → `{ choose: [{ choice_id, gym_name, first_name }] }` with a short-lived signed `choice_id` (5 min, encrypt `user_id`); the client calls again with `{ phone, pin, choice_id }`.
  - Per-account lock: 5 wrong PINs → that phone locked for 15 min (`RateLimiter` key `member-pin:{last10}`) AND per IP. Locked → 429 "Too many tries. Wait 15 minutes or ask the gym to send a new link."
- Staff `login` fix: get ALL users matching the email/phone (exclude `role=member`), check the password against each, pick the first that matches; add a per-account RateLimiter (10 wrong tries / 15 min for that login id) on top of the IP throttle. Keep the same response shape and messages.
- `resolveMember` for role `member`: use `$user->member_id` (same gym) first; if null, keep the old phone/email match.

## Step 3. Login screens (frontend)
- `Login.tsx`: first screen shows two large cards: **"I am a member"** (goes to `/m/login`) and **"I work at the gym"** (the existing email/phone + password form). Password field starts empty. The demo quick-login block and `fillDemo` render ONLY when `import.meta.env.DEV` is true; never the Super Admin button in production builds.
- `MemberLogin` at `/m/login`: big mobile input (numeric keypad, 10 digits), then a 4-6 box PIN pad (same number pad style as the Phase 10 kiosk), "Forgot PIN? Ask your gym to send a new link on WhatsApp." Gym/profile chooser as big `ListRow`s when the server returns `choose`.
- Access link page at `/m/:token` (public route): "Namaste {first_name}! Welcome to {gym}" → set PIN twice → logged in → portal. Expired → the plain message plus a "Call the gym" hint (no other actions).
- After a member logs in for the first time and `members.app_consent_at` is null: one consent sheet ("We keep your photo, weight and workout notes only for your gym. You can ask us to delete them.") with a tick and "Continue". `POST /api/member-portal/consent` sets the timestamp.

## Step 4. Split the portal (no behaviour change first)
- Commit A (mechanical): move `MemberPortal.tsx` into `src/pages/member/` by the section map: `MemberApp.tsx` (shell + bottom tabs), `TodayTab.tsx`, `PassTab.tsx`, `ProgressTab.tsx` (old Progress + Attendance calendar), `PayTab.tsx` (old Payments), `MoreTab.tsx` (history, PT sessions, exercise videos, diet plan, help, logout, language), `modals/WorkoutStepper.tsx`, `modals/MeasurementsSheet.tsx`, `modals/ExerciseVideo.tsx`, `modals/BigPass.tsx`, `modals/RenewRequest.tsx`, `modals/InvoiceReceipt.tsx`, `hooks/usePortalData.ts`, `types.ts`. `MemberPortal.tsx` becomes a 2-line re-export so `/portal` and staff preview keep working. No file over 350 lines. Build passes.
- Commit B (data): new `GET /api/member-portal/bootstrap` returns in ONE response what the first screen needs: `profile` (name, photo, member_code, plan, end_date, days_left, valid_today, due, gym name + UPI settings), `today` (same shape as `fitness-today`), `streak`, `week_visits`, `week_target`. Today loads only `bootstrap`; other tabs load their own endpoint when first opened. Cache the last `bootstrap` and pass data in `localStorage` (key per user id) so Today and Pass show offline with a small "Offline: last updated 9:40" line. **First load ≤ 4 requests** (count them in the Network panel).
- Member layout: no staff sidebar. Simple top bar (gym name, language switch) + bottom bar with 5 tabs: Today · Pass · Progress · Pay · More. Lazy-load each tab and modal.

## Step 5. Today, Pass, Pay (restyle with the kit)
- Today: "Good morning, Rahul" + streak chip; one workout card with a big red **Start workout** (opens the existing stepper: large +/- for reps and weight, rest timer starts by itself after each set); meals as 4 big ticks (breakfast, lunch, snack, dinner — existing toggle API); water "+1 glass" button with glasses count. If no plan: "Your trainer has not given a plan yet" (no fake content).
- Pass: big rotating QR (`useMemberPass`), photo, first name, member code, days-left ring, "Fee due ₹X" if due. Offline: QR greyed + member code in large letters + "Show this at the desk". Screen brightness hint text only (no API).
- Pay: due amount hero card; if gym has `upi_id`: "Pay by UPI" (UPI intent link on phones + QR on desktop, from `lib/upi.ts`) and a line "After paying, show the screenshot at the desk" (no automatic verification); existing Razorpay online pay keeps working when enabled; receipts list (open public receipt `/r/:payment` from Phase 09 when available); "Ask to renew" button → existing `renew-request`.

## Step 6. Habit (small, honest)
- Progress tab: weekly visits ring against `week_target` (default 4, member can change 2-6 via existing `goals`), month calendar of visit days (from `attendance`), gentle streak (counts weeks where target was met; up to 2 rest days in a row do not break a day streak), weight line chart from `my-progress` (simple SVG, no chart library), "Add today's weight" (existing `record-progress`).
- "Invite a friend" in More: `POST /api/member-portal/invite-friend` `{ name, phone }` → creates a `Lead` in the member's gym (`source='referral'`, `notes='Referred by {member name} ({member_code})'`, `branch_id` = member branch), duplicate phone in the gym → reuse existing lead; then opens WhatsApp to the friend with a short invite text. Throttle 10/day per member.
- "Download or delete my data" in More: `POST /api/member-portal/data-request` `{ type: download|delete }` → creates a support ticket for the gym (existing `SupportTicket` model, category `general`, subject "Data download request" / "Data delete request") and shows "Your gym will contact you". No automatic deletion.

## Step 7. Staff "App access" button
- `MemberProfile.tsx`: one secondary button **"Send app access"** → sheet: member phone, language, "Send on WhatsApp" (calls Step 1 endpoint, then `openWhatsApp(phone, message)`), and "Copy link". Shows "Last sent 2 days ago" / "Using the app" (user exists with pin) if known (add `app_status: none|sent|active` to the member show response only if trivial; otherwise Needs follow-up).

## Tests (`tests/Feature/MemberAccessTest.php`, + `RolePermissionTest`)
- Staff without `members.manage` cannot create access; front desk with it can; link works once, second use → 410; expired (travel 49 h) → 410.
- Set PIN rejects `1234`/`0000`; after set, member-login with right PIN → token; wrong PIN 5× → 429 for that phone even from another IP.
- Same phone in two gyms → `choose` list; picking a choice logs into the right gym; a tampered `choice_id` → 422.
- Member A's token cannot read member B's `profile`, `payments`, `pass`, `my-progress` (pass `member_id` of B → still A's data or 403); member cannot call any staff route (`/api/members`, `/api/payments`) → 403.
- Staff login: two users share a phone; the second user's password logs into the second user.
- `bootstrap` returns the documented keys in ≤ 12 queries (assert with `DB::getQueryLog`).
- `invite-friend` creates one lead with `source=referral` in the member's gym only.

## Done when
A member created at the counter can log in on another phone using only the WhatsApp link and then mobile + PIN. Portal first load ≤ 4 requests. No file in `src/pages/member/` over 350 lines. Super Admin demo button is not in `npm run build` output (`grep -r "gymbusinessos.com" frontend/dist` finds nothing). A member cannot see anyone else's data.

## Before you finish
1. `cd backend && php artisan test` and `cd frontend && npm run build`. Paste the real result lines. If something fails, fix it or report it; never delete or weaken a test to pass.
2. `npm run theme:lint -- --strict` and `node src/theme/contrast.mjs`.
3. Check only this phase's screens (`/login`, `/m/login`, `/m/:token`, member Today/Pass/Progress/Pay/More, staff "Send app access" sheet) at 375px and 1280px, light and dark, in Marathi, on a scratch copy of the database (never the developer's real DB).
4. Append to `docs/antigravity/PROGRESS.md`, at most 12 lines: phase, commits, what changed, new endpoints/components and how to use them, test result, Needs follow-up, what you did NOT verify.
5. Stop. Do not start the next phase.
