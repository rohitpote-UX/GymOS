# PHASE 07: Simple Mode navigation and the "Today" home

You are working on **Gym Business OS**, a multi-gym management app for Indian gyms. Laravel 12 API in `backend/`, React 19 + TypeScript + Vite 6 + Tailwind 4 PWA in `frontend/`. Languages: English, Hindi, Marathi. Users include people with little schooling, on cheap Android phones. Windows machine; PHP 8.2, Node 24.

## Rules for this phase
1. Your memory is small (100k tokens). Read only the files named here. Before opening a file check its line count; over 400 lines, grep first and read ranges. Never open package-lock.json, node_modules, dist, `src/locales/*.json` (use `node scripts/i18n.mjs`), or seeders in full.
2. Work ONLY on this phase and ONLY in "Files you may change". If another file must change, write it under "Needs follow-up" in your report instead. Exception: a one-line import or route needed to make your new file work.
3. Do not remove any existing feature, route or API field. Every page that exists today must still be reachable (by menu, More, or search) for the roles that can use it now.
4. "Already checked" facts were verified on 1-4 Dec 2026 up to commit 65ee5c1 (end of Phase 06): do not repeat that investigation. [PROVEN] = reproduced by running code. [SEEN] = seen in the running app. [READ] = read in the code, not run. Line numbers marked ~ may have moved: grep for the named code. If a fact no longer holds, skip that step and say so.
5. Tenant safety (backend part): every query goes through the gym scope; never take gym_id from the client; respect Phase 01 permissions.
6. Every new visible text goes through t() with en, hi and mr, added with `node scripts/i18n.mjs add …`. Words: short, spoken, one or two words per label.
7. Build every new screen with the Akhada kit from Phase 06 (`import { Button, Card, ListRow, HisaabStrip, StatusPill, Sheet, … } from '../components/ui'`), the feedback kit (`toast`, `confirmSheet`) and the formatters (`money`, `shortDate`, `relativeDay`). No new hex colours, no text under 13px, every tap target ≥ 44px, the main action 52px.
8. No new dependency. No console errors.
9. Never ask for, print or store real keys or passwords.

## Start
- `git status` must be clean. On `main`, `frontend/src/components/ui/index.ts` must exist (Phase 06 merged). If not, stop and say "Phase 06 is not merged".
- `git switch main` and `git switch -c improve/phase-07`.
- Read `docs/antigravity/PROGRESS.md` (short). Do not read the other phase files or the review.
- Open `/dev/kit` once (`npm run dev`) or read `src/components/ui/index.ts` to learn the kit's props. Do not re-read every kit file.
- Plan in at most 10 lines, then build in small commits (one per step).

## Goal
Someone who can use WhatsApp can run the gym. Five things on the bottom bar, one "+" for the four daily jobs, and a Today screen that answers "how much came in" and "who do I deal with now" with one button per person. Nothing is removed: advanced pages move one tap away under More.

## Already checked (do not redo)
Shell and navigation:
- [READ] `src/components/Layout.tsx` (765 lines) holds the desktop sidebar (~138-350), mobile header (~352-405), mobile drawer (~407-555), a hardcoded mobile bottom bar per role (~558-750, NOT generated from the navigation config, ignores modules and most roles), and mounts `GlobalSearchModal` and `QuickActionsModal` (~752-760).
- [READ] `src/config/navigationConfig.ts` (448 lines): `NAVIGATION_DESTINATIONS` (8 groups, ~28 sub-items, each with `roles` and `module`) and `getFilteredNavigation(user)` (~379). Phase 05 left a bug: the outbox button in Layout (~321 and ~388) has `disabled={isSyncing || !isOnline}`, so the "Waiting to send" panel cannot be opened while offline, exactly when it is needed.
- [READ] `src/App.tsx` (259 lines): lazy routes; `StaffIndexRoute` (~63) sends front_desk/receptionist → /attendance, accountant → /payments, inventory_manager → /inventory, others → Dashboard. Role route groups for member, trainer and staff. Keep the URLs.
- [READ] `src/components/QuickActionsModal.tsx` (131 lines): 5 actions (Add member, Attendance, Collect payment, POS sale, Expense).
- [SEEN] The phone dashboard repeats Add, Attendance and Collect three times (header buttons, quick-action tiles, the ⚡ menu). KPIs push the real work below the fold. Four header icons compete with the gym name.
Data:
- [READ] `src/pages/Dashboard.tsx` (817 lines) calls `GET /api/owner-dashboard` (`permission:dashboard.owner`, owner + branch_manager). Its blocks: period filter, KPI cards, attention cards, quick actions, setup guide, profit formula, branch table (never shows, reads `branch_performance` while the API sends `branches`; the branch profit ignores product cost, so do not just rename it).
- [READ] Phase 03 `WorklistService` fills `action_items` nightly at 06:00 with types `expiring_membership`, `expired_membership`, `absent_member`, `dues_overdue`, `birthday_today`, `lead_followup`; each has `severity`, `due_date`, `branch_id`, and `metadata` with `member_id`, `phone` and the amount or date. `GET /api/action-center` returns `{ items: <paginator of 30>, radar: {…counts} }`; resolve via `POST /api/action-center/{id}/resolve` (`actions.manage`).
- [READ] Phase 04B `CashSummaryService::forDay(int $branchId, string $date)` returns money in/out per method and per source, `expected_cash`, and `by_collector`.
- [READ] `GET /api/attendance/today-stats` has `currently_inside` and today's count.

## Files you may change
Frontend: `src/components/Layout.tsx` (split into `src/components/shell/`: `AppShell.tsx`, `Sidebar.tsx`, `TopBar.tsx`, `BottomBar.tsx`, `MoreSheet.tsx`, `PlusSheet.tsx`, `BranchSwitcher.tsx`, `OfflineBar.tsx`; keep `Layout.tsx` as a thin wrapper so imports keep working), `src/config/navigationConfig.ts`, `src/components/QuickActionsModal.tsx` (delete or reduce to a wrapper of PlusSheet), `src/components/GlobalSearchModal.tsx` (style + add pages to search results), `src/context/UiModeContext.tsx` (new), `src/pages/today/` (new: `TodayPage.tsx`, `WorkCard.tsx`, `useToday.ts`, `NewGymSteps.tsx`), `src/pages/Dashboard.tsx` (becomes the "Business" page: keep its content, only the route and title change), `src/App.tsx` (routes only), locale keys via the script.
Backend: `app/Http/Controllers/Api/TodayController.php` (new), one route in `routes/api.php`, `tests/Feature/TodayTest.php` (new). No other backend file.

## Step 1. Navigation model
In `navigationConfig.ts` add (keep the old export for the sidebar's "All pages" list and for search):
```ts
export type Role = 'gym_owner'|'branch_manager'|'front_desk'|'receptionist'|'trainer'|'accountant'|'inventory_manager'|'member';
export interface NavItem { id: string; labelKey: string; defaultLabel: string; to: string; icon: LucideIcon; module?: string; roles?: Role[]; advanced?: boolean; group: 'gym'|'money'|'shop'|'grow'|'me' }
export function bottomBarFor(user, simpleMode): NavItem[]   // max 5, ⊕ in the middle where listed
export function moreItemsFor(user, simpleMode): Record<group, NavItem[]>
```
Bottom bar (icon + ONE word):
| Role | Items |
|---|---|
| gym_owner, branch_manager | Today `/`, Members `/members`, ⊕, Money `/payments`, More |
| front_desk, receptionist | Check-in `/attendance`, Members, ⊕, Money `/payments`, More |
| trainer | My members `/trainer-portal`, Check-in `/attendance`, Workouts `/workouts`, More |
| accountant | Money `/payments`, Udhar `/pending-payments`, Expenses `/expenses`, More |
| inventory_manager | Sell `/pos`, Stock `/inventory`, Purchases `/purchases`, More |
| member | unchanged in this phase (Phase 11 rebuilds the member app) |
Filter every item by role AND active module, exactly like `getFilteredNavigation` does; an item whose module is off disappears (the bar shrinks; never shows a dead tab). "Money" points to `/payments` now; Phase 13 will turn it into a hub.

## Step 2. Simple Mode
- `UiModeContext`: `simpleMode` boolean, default ON for every user; stored per user in localStorage `gym_ui_mode:{userId}` (server storage comes later; note it).
- Simple Mode hides from More (still reachable through search and by turning it off): AI Advisor, Profitability, Purchases & Suppliers, Reports, WhatsApp templates, Branch management, Business (old dashboard), Audit-type pages. Mark them `advanced: true`.
- Toggle in More ("Simple view" switch with one-line explanation).

## Step 3. Shell
- Phone: `TopBar` = gym name + branch (tap opens `BranchSwitcher` sheet; hidden if only one branch), search icon, avatar (sheet with language, theme, Simple view, logout). Nothing else in the header.
- `BottomBar` from step 1; the ⊕ is a raised 56px red circle opening `PlusSheet`.
- `PlusSheet`: 4 big tiles (2×2, 96px+): **New member** `/members?action=new`, **Take fee** `/payments?action=new`, **Check-in** `/attendance`, **Expense** `/expenses?action=new` (if Expenses.tsx does not read `action=new`, open `/expenses`; note it). Add **Sell** as a 5th tile only if `pos_inventory` is on and the role may sell. Tiles respect permissions.
- `MoreSheet` (also reachable at route `/more` so back works): search box on top, then icon grid in 4 groups **Gym**, **Money**, **Shop**, **Grow**, each icon + 1-2 words. Only items the role may open.
- Desktop (≥ 1024px): left rail with the same items + "All pages" expandable list from the old config. Remove duplicated action buttons from the old sidebar header.
- `OfflineBar`: thin amber bar "No internet: actions are saved on this phone (N)". Tapping it opens the Phase 05 outbox panel. The outbox button must work offline (remove `!isOnline` from its `disabled`).
- Search (`GlobalSearchModal`): also lists pages ("Udhar", "Reports", …) by translated name, filtered by role/module, so hidden advanced pages are always findable.

## Step 4. Today API
`GET /api/today` → `TodayController`, middleware `staff`, any staff permission (it shapes itself by role). One request, ≤ 10 queries, cached 30 s per user+branch (`Cache::remember`), invalidated when an action item is resolved through the existing endpoint is NOT required (30 s is fine).
Response:
```json
{
  "date": "2026-12-04",
  "money": { "visible": true, "in_total": 0, "by_method": {"cash":0,"upi":0,"card":0,"online":0}, "out_total": 0 },
  "inside_now": 0, "checkins_today": 0,
  "work": [ { "id": 1, "type": "dues_overdue", "severity": "critical", "title": "...", "member_id": 1, "member_name": "...", "phone": "98…", "amount": 1500, "date": "2026-12-01", "action": "take_fee|renew|call|remind|open" } ],
  "work_total": 23,
  "new_gym": false
}
```
- `money` from `CashSummaryService::forDay(activeBranch, today)`; `visible` only for roles with `payments.view` (front desk sees today's collection, not profit). Trainer: `visible=false`.
- `work`: pending action items of the active branch, ordered critical → warning → info, then due date; max 5 in `work`, total in `work_total`. Trainer sees only items whose member is assigned to them (`members.assigned_trainer_id`) and only types `absent_member`, `expiring_membership`, `birthday_today`. Front desk does not see `lead_followup` unless they have `leads.view`.
- `action` per type: `dues_overdue` → `take_fee`; `expiring_membership`/`expired_membership` → `renew`; `absent_member` → `call`; `birthday_today` → `remind` (WhatsApp wish); `lead_followup` → `call`.
- `new_gym`: gym has 0 members (then `work` is empty).
- `TodayTest`: owner sees money and 5 work items; trainer sees only assigned members' items and no money; front desk sees money but not leads without `leads.view`; another gym's items never appear; ≤ 10 queries (`DB::enableQueryLog`).

## Step 5. Today page (`/` for owner and branch_manager)
Top to bottom, phone first:
1. `HisaabStrip`: "Today ₹X collected", split "Cash ₹a · UPI ₹b · Online ₹c" (hidden if `money.visible` is false).
2. **Do now**: up to 5 `WorkCard`s. Each = avatar initials + name + one-line reason ("Fee ₹1,500 due since 1 Dec", "Membership ends in 2 days", "Not seen for 9 days") + ONE button for its `action`:
   - take_fee → `/payments?action=new&member_id=…`
   - renew → `/members?member=…&action=renew` (if Members.tsx does not support it, open `/members?search=<member_code>`; note it for Phase 08)
   - call → `tel:` link
   - remind → `https://wa.me/91<phone>?text=…` with a short polite text in the user's language
   - plus a small "Done" (✓) that resolves the item with note "Done from Today" and shows `toast.undo` (undo = do nothing on the server if tapped within 6 s; only send the resolve after the undo time).
   "See all 23" opens `/action-center`.
3. "Inside now: 23" tile linking to `/attendance`.
4. Small link "Business numbers" → `/business` (the old dashboard), only for owner/manager.
- Loading: skeletons, never zeros (keep the Phase 00 rule). Error: friendly card with Retry.
- `new_gym` → `NewGymSteps`: 3 big steps with ticks: Add a plan (`/plans`) → Add a member (`/members?action=new`) → Print the check-in QR (`/attendance` QR tab). Each ticks itself when done (plans count, members count, QR exists; read from existing APIs you already call or add them to `/api/today` as `setup: {plans, members, qr}`).
- Route: `/` for owner/manager renders TodayPage; the old Dashboard moves to `/business` (same component, title "Business"). Other roles keep their Phase 01 redirects.

## Step 6. Check
- `php artisan test` (all pass) and `npm run build` (+ i18n check).
- At 375px and 1280px, light and dark, in Marathi and English, for owner, front desk and trainer: count taps.
  - Take a fee for a member shown in Do now: ≤ 3 taps before typing the amount.
  - Check in someone from the bottom bar: ≤ 2 taps before search.
  - Every page in the old menu is still reachable for owner (list any that is not).
- With the pos module off, the bar has no Sell/Stock items; with it on, inventory_manager sees Sell.
- Offline (DevTools): the amber bar shows; the outbox panel opens.
- If the browser tool is blocked, say so plainly and list what you checked by code and tests.

## Out of scope: write under "Needs follow-up"
Members page redesign and the renew action inside Members (08), the counter/take-fee flow (09), Money hub (13), member app (11), sending reminders in bulk (12), saving Simple Mode on the server.

## Before you finish
1. Paste the real result lines of the tests and the build. If something fails, fix it or report it; never delete or weaken a test to make it pass.
2. Append to `docs/antigravity/PROGRESS.md`, at most 12 lines: phase 07, commit, the new routes (`/`, `/business`, `/more`, `/api/today`), the shell components and `bottomBarFor`/`moreItemsFor`, tap counts measured, test result, Needs follow-up, what you did NOT verify.
3. Stop. Do not start the next phase.
