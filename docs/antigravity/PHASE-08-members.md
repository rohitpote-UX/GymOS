# PHASE 08: Members: split the giant page, a fast list, a clear profile

You are working on **Gym Business OS**, a multi-gym management app for Indian gyms. Laravel 12 API in `backend/`, React 19 + TypeScript + Vite 6 + Tailwind 4 PWA in `frontend/`. Languages: English, Hindi, Marathi. Users include people with little schooling, on cheap Android phones. Windows machine; PHP 8.2, Node 24.

## Rules for this phase
1. Your memory is small (100k tokens). Read only the files named here. Before opening a file check its line count; over 400 lines, grep first and read ranges. **`frontend/src/pages/Members.tsx` is 2,328 lines (≈35k tokens): NEVER open it whole.** Use the section map below and read ranges of ≤ 250 lines. Never open package-lock.json, node_modules, dist, `src/locales/*.json` (use `node scripts/i18n.mjs`) or seeders in full.
2. Work ONLY on this phase and ONLY in "Files you may change". If another file must change, write it under "Needs follow-up" in your report instead. Exception: a one-line import or route needed to make your new file work.
3. Do not remove any existing feature, route or API field. Every action that exists today on Members (add, search, filters, detail tabs, renew, freeze, unfreeze, extend, cancel, collect dues, WhatsApp, contact picker, lead auto-detect) must still work.
4. "Already checked" facts were verified on 4 Dec 2026 at commit be7254c (main, after the theme merge; Phase 07C may have changed class names since): do not repeat that investigation. [PROVEN] = measured by running code. [SEEN] = seen in the running app. [READ] = read in the code. Line numbers marked ~ may have moved after 07C: grep for the named code.
5. Tenant safety: every query through the gym scope; never take gym_id from the client; respect Phase 01 permissions (`members.view`, `members.manage`, `members.freeze`, `payments.record`).
6. Every new visible text goes through t() with en, hi and mr, added with `node scripts/i18n.mjs add …`. Plain spoken words.
7. Look and feel: follow `docs/antigravity/THEME.md` ("Iron & Signal"): kit components from `src/components/ui`, tokens only, one red main action per screen, green only for paid/received, `.ak-card` cards, sentence case, `npm run theme:lint` clean for the files you touch.
8. No new dependency. No console errors. Money and numbers through `money()`, `formatNumber()`, `shortDate()`, `relativeDay()`.
9. Never ask for, print or store real keys or passwords.

## Start
- `git status` must be clean. On `main`, `frontend/scripts/theme-lint.mjs` must exist (Phase 07C merged). If not, stop and say "Phase 07C is not merged".
- `git switch main` and `git switch -c improve/phase-08`.
- Read `docs/antigravity/PROGRESS.md` (short) and `docs/antigravity/THEME.md`.
- Plan in at most 10 lines, then build in small commits (one per step).

## Goal
The owner or front desk finds any member in two seconds, sees at a glance who is fine, who owes money and who is leaving, and acts in one tap: renew, collect, call, WhatsApp. The page loads fast on a cheap phone. The code becomes small files that later phases can change safely.

## Already checked (do not redo)
Page [READ]:
- `src/pages/Members.tsx` is one component (`export default function Members()` at ~136) with 55 `useState`s. Section map (comments in the file): types `MembershipPlan` ~39, `Member` ~46, `MemberDetail` ~81; list load ~223 (`GET /members?…`); plans + trainers ~235 (`/membership-plans?active=1`, `/trainers`); `?action=new` opens add ~246; detail load ~266 (`GET /members/{id}`); add submit ~314 (`POST /members`); freeze ~330, unfreeze ~347, extend ~362, cancel ~381; renew ~416 (`POST /member-memberships/renew`); drawer collect ~446 (`/pending-payments/{id}/collect`) or ~452 (`/payments`); contact picker + lead lookup ~549-640 (`/members?search=`, `/leads?search=`).
  JSX: Header ~670, Filter/Search ~701, list ~741 (mobile cards ~745-848, desktop table ~849-988), Detail drawer ~989-1376 (header ~993, financial banner ~1032, tabs ~1067, body ~1120, lifecycle actions ~1198), Freeze modal ~1377, Extend ~1423, Cancel ~1469, Renew ~1529-1720, Add member ~1721-2110 (phone + contact picker ~1806, name ~1856, plan ~1885, payment ~1911, optional details ~2037), multiple-phone picker ~2111, drawer collect modal ~2182-2328.
- 9 `alert(`/`confirm(` calls (~269, ~340, ~347, ~355, ~372, ~392, ~432, ~468, ~549).
- URL params read today: `search`, `status`, `has_due`, `action=new`. Not supported, though other screens link to them: `member=<id>` + `action=renew` (Today "Do now" Renew, Phase 07 note) and `filter=…`. Today (07B) links to `/members?status=active` and `/members?status=expired`.
- The frontend does not handle the Phase 04A server answers: 422 `{code:'duplicate_phone', existing_member:{id,name,member_code}}` (retry with `allow_duplicate_phone=true`) and 409 `{code:'possible_duplicate', existing_membership_id}` (retry with `force=true`).
[SEEN] (owner, phone, Marathi): each member card is ~300px tall (one card per screen), shows the raw English status "active", "Plan"/"Contact / Trainer" labels in English, and a green "View Details" button. The add form is good (phone first, contact picker, name, plan, "More options"); its first-name label shows "पहिले नाव * *" (double star).
API [READ]:
- `MemberController::index` (~20): filters `branch_id` (default current branch), `status` (members.status, kept in sync nightly since Phase 03), `trainer_id`, `has_due` (outstanding_balance > 0), `search` (LIKE on name, phone, code, email); eager-loads branch, `activeMembership.plan`, trainer; `withCount(payments, attendance)`; `paginate(per_page=20)`; returns FULL member rows, including `photo_data` (base64 image) for every member.
- `show` (~200) loads all memberships with plans and freezes, ALL payments, 20 invoices, 30 attendance, 50 ledger rows, 20 PT sessions and 20 POS orders in one response.
- Photos: `members.photo_data` (base64 text column) via `POST /members/{id}/photo` (`updatePhoto` ~262). `config/filesystems.php` has the `public` disk (`storage/app/public`, url `APP_URL/storage`) but `public/storage` is not linked.
- Helpers from Phase 03: `MemberMembership::isValidOn()`, `daysLeft()`, `scopeCoveringDate()`, `Member::activeMembership()` (covering today), `currentMembership()`, `nextMembership()`, `syncStatusFromMemberships()`. Phase 04B: `Member::dueBreakdown()`.

## Files you may change
Frontend: `src/pages/Members.tsx` → becomes a thin wrapper re-exporting `src/pages/members/MembersPage.tsx`; new folder `src/pages/members/` (`MembersPage.tsx`, `MemberList.tsx`, `MemberRow.tsx`, `FilterChips.tsx`, `MemberProfile.tsx`, `profile/OverviewTab.tsx`, `profile/PaymentsTab.tsx`, `profile/AttendanceTab.tsx`, `profile/FitnessTab.tsx`, `dialogs/AddMemberSheet.tsx`, `dialogs/RenewSheet.tsx`, `dialogs/FreezeSheet.tsx`, `dialogs/ExtendSheet.tsx`, `dialogs/CancelSheet.tsx`, `dialogs/CollectSheet.tsx`, `dialogs/PhonePickerSheet.tsx`, `hooks/useMembers.ts`, `hooks/useMemberDetail.ts`, `types.ts`, `memberStatus.ts`), locale keys via the script.
Backend: `app/Http/Controllers/Api/MemberController.php` (index, show, updatePhoto, and one new `counts` action), `app/Http/Resources/MemberListResource.php` (new), one route for counts in `routes/api.php`, `app/Console/Commands/MovePhotosToStorage.php` (new), one migration (`members.photo_path` nullable), `tests/Feature/MemberListTest.php` (new).

## Step 1. Mechanical split (no behaviour change)
Move code into the files above by section, using the map. Same JSX, same state, same API calls; shared state lives in `MembersPage` and is passed down, or in the two hooks. No file over 350 lines. `npm run build` must pass, and the page must behave exactly as before (open add, detail, renew, freeze, collect once each). Commit "refactor(members): split page into folder, no behaviour change".

## Step 2. List API that scales
- `GET /api/members` keeps its current filters and adds `filter`: `all | due | ending | expired | absent | new | frozen` (computed on the server):
  - `due`: dues > 0 (`outstanding_balance` is kept equal to `dueBreakdown().total` since 04B)
  - `ending`: membership valid today and ends within 7 days, no future membership
  - `expired`: no membership covering today and none in the future, last one ended in the last 90 days
  - `absent`: membership valid today and no check-in for 7+ days (or never, joined 7+ days ago)
  - `new`: joined in the last 30 days
  - `frozen`: current membership frozen
  - `status=active|expired` keeps working (Today links use it).
- Response rows use `MemberListResource` (no `photo_data`, no internal fields): id, member_code, name, phone, photo_url, status, plan name, start/end date, `days_left`, `valid_today`, `due`, `last_visit`, trainer name, branch name. Keep the paginator shape `{ data, current_page, last_page, total, … }`.
- `search`: digits only → match the normalised phone suffix (≥ 4 digits) or member code; letters → name (first, last, "first last"). Order: exact code, phone match, name, then latest.
- `GET /api/members/counts` (same permission as index): `{ all, due, ending, expired, absent, new, frozen }` for the current branch, ≤ 8 queries, cached 60 s per branch.
- `show`: keep the response keys the profile uses, but limit lists: last 12 memberships, last 30 payments (+ `payments_total`), 30 attendance, 20 of the rest; add `due_breakdown` and `days_left`.
- `/members` with 20 rows must be ≤ 25 KB and ≤ 8 queries; counts ≤ 8 queries (assert in tests).

## Step 3. List screen (phone first)
- `PageHeader` "Members" + red primary "Add member" (52px on phone). `SearchBox` (debounce 300 ms, cancels the previous request, `inputmode="search"`; digits search phone/code).
- `FilterChips` with counts: All, Due, Ending, Expired, Absent, New (Frozen only if > 0). The chip state lives in the URL (`?filter=due`) so Today and the back button work; `status` and `has_due=1` map to the right chip.
- `MemberRow` (64-72px, `ListRow` style): photo or initials, name, second line "Plan · 12 days left" or "Expired 5 days ago" or "Frozen till 20 Dec", right side the due amount in amber if > 0, else a status pill. Quick icons: call (`tel:`), WhatsApp (`wa.me`, short greeting in the user's language). Tap → profile.
- Status words and colours from one helper `memberStatus.ts` (`active`, `ending`, `expired`, `frozen`, `new`, `due`) → `StatusPill`. No raw English status text anywhere.
- Infinite scroll 20 at a time with a "Load more" fallback button; skeleton rows while loading; `EmptyState` per filter ("No one owes money").
- Desktop ≥ 1024px: the same rows in a `DataTable` (name, plan, ends, due, last visit, actions), profile opens in a right-side panel instead of a full page.

## Step 4. Profile
- Route: `/members/:id` (phone) and the side panel on desktop; `?member=<id>` on `/members` opens it too.
- Header card: photo, name, member code, phone (call, WhatsApp), `StatusPill`, plan with end date and days left. If dues > 0, a hero-style amber line "₹2,500 due" with the due date.
- Two big buttons: red primary **Renew** and secondary **Take fee** (Take fee opens `/payments?action=new&member_id=…` until Phase 09 replaces it). Freeze, Extend, Cancel under a "⋯" menu, shown only with `members.freeze`; each opens its sheet; Cancel uses `confirmSheet`.
- Tabs: Overview (membership history, trainer, notes, emergency contact), Payments (invoices + receipts, dues breakdown), Attendance (last 30 visits + monthly count), Fitness (link to the existing workout/diet views; read-only summary if the API already gives it).
- `?action=renew` with `member=<id>` opens the Renew sheet directly (Today "Do now").

## Step 5. Add member, renew and collect sheets
- Keep the current add flow (phone first, contact picker, lead auto-detect, name, plan, payment, more options) in `AddMemberSheet` using `Field`, `MoneyField`, `ChoiceChips`. Fix the double star. Required fields marked once.
- Handle `duplicate_phone`: show "This number belongs to <name> (<code>)" with buttons **Open member** and **Add anyway (family)** (retries with `allow_duplicate_phone=true`).
- Handle `possible_duplicate` (409): "A <plan> sale for this member was just made" with **Open it** and **Sell again** (retries with `force=true`).
- Every sale/collect submit generates a `client_uuid` once per open sheet and disables the button while sending (04A de-duplicates).
- Replace all 9 alerts/confirms with `toast` / `confirmSheet`. After a successful renew or collect: `toast.success` + refresh the row and counts (no full reload).

## Step 6. Photos out of the database
- Migration: `members.photo_path` (nullable). `updatePhoto` accepts an image file (`image`, max 2 MB, jpg/png/webp) OR the old `photo_data` base64; resizes to max 512px on the client before upload (canvas, WebP 0.8; JPEG fallback); stores on the `public` disk under `members/{gym_id}/{member_id}-{hash}.webp`; returns `photo_url`.
- Command `members:move-photos-to-storage {--apply}` (dry run by default, per gym in `CurrentGym::run`) converts existing `photo_data` into files and fills `photo_path`; it does not delete `photo_data` (a later cleanup). Do not run `--apply` on the developer's database.
- The list and profile use `photo_url`; `photo_data` is never sent in list responses.
- Note in the report that production needs `php artisan storage:link`.

## Step 7. Tests (`MemberListTest`)
Each filter returns the right members (use `travelTo`); counts match the filters; search by name, 4-digit phone suffix and code; list rows contain no `photo_data`; ≤ 25 KB for 20 rows and query limits; other gym's members never appear; trainer gets 200 on list but 403 on create (Phase 01); photo upload stores a file and returns `photo_url`; the move-photos command dry run writes nothing and `--apply` moves one photo.

## Done when
- `php artisan test` and `npm run build` (+ i18n) pass; `npm run theme:lint` clean for `src/pages/members/`. Paste the result lines.
- No file in `src/pages/members/` over 350 lines.
- At 375px in Marathi (owner and front desk) and 1280px: find a member by 4 digits of the phone in under 2 s; one card per ~72px; Renew from the profile in ≤ 2 taps; duplicate phone shows "Open member"; Today "Do now" → Renew opens the Renew sheet for that member.
- If the browser tool is blocked, say so plainly and list what you verified by tests and code.

## Out of scope: write under "Needs follow-up"
The one counter flow for taking money (09), camera check-in (10), member login and app (11), WhatsApp reminder runs (12), deleting `photo_data` after migration, bulk import (16).

## Before you finish
1. Paste the real result lines of the tests, the build and theme lint. Never delete or weaken a test to make it pass.
2. Append to `docs/antigravity/PROGRESS.md`, at most 12 lines: phase 08, commits, new files and the `filter` values, `GET /members/counts`, photo command, sizes measured, test result, Needs follow-up, what you did NOT verify.
3. Stop. Do not start the next phase.
