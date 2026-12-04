# PHASE 07B: Today = the whole business at a glance (owner and manager)

You are working on **Gym Business OS**, a multi-gym management app for Indian gyms. Laravel 12 API in `backend/`, React 19 + TypeScript + Vite 6 + Tailwind 4 PWA in `frontend/`. Languages: English, Hindi, Marathi. Users include people with little schooling, on cheap Android phones. Windows machine; PHP 8.2, Node 24.

## Rules for this phase
1. Your memory is small (100k tokens). Read only the files named here. Before opening a file check its line count; over 400 lines, grep first and read ranges. Never open package-lock.json, node_modules, dist, `src/locales/*.json` (use `node scripts/i18n.mjs`), or seeders in full.
2. Work ONLY on this phase and ONLY in "Files you may change". If another file must change, write it under "Needs follow-up" in your report instead.
3. Do not remove any existing feature, route or API field. `/api/today` keeps its current fields; new data goes in a new endpoint.
4. "Already checked" facts were verified on 4 Dec 2026 against the Phase 07 branch (Today page running, screenshot by the owner): do not repeat that investigation. [SEEN] = seen in the running app. [READ] = read in the code, not run. Line numbers marked ~ may have moved: grep for the named code.
5. Tenant safety: every query goes through the gym scope; never take gym_id from the client; respect Phase 01 permissions.
6. Every new visible text goes through t() with en, hi and mr, added with `node scripts/i18n.mjs add …`. Labels: 1-3 spoken words. Numbers always Latin digits via `money()`/`formatNumber()`.
7. Build with the Akhada kit (`src/components/ui`), tokens and formatters from Phase 06. No new hex colours, no text under 13px, taps ≥ 44px. Charts: inline SVG only, no chart library.
8. No new dependency. No console errors.
9. Never ask for, print or store real keys or passwords.

## Start
- `git status` must be clean. On `main`, `backend/app/Http/Controllers/Api/TodayController.php` and `frontend/src/pages/today/TodayPage.tsx` must exist (Phase 07 merged). If not, stop and say "Phase 07 is not merged".
- `git switch main` and `git switch -c improve/phase-07b`.
- Read `docs/antigravity/PROGRESS.md` (short). Do not read the other phase files or the review.
- Plan in at most 10 lines, then build in small commits.

## Goal
The owner opens the app and, in one screen and about ten seconds, understands the whole business: today's money, this month against last month, profit, udhar, member health (joining, renewing, leaving), enquiries, shop, and who to deal with now. It must look like a professional business dashboard, calm and well organised, not a list of loose cards. Every number is tappable and leads to the page that explains it.

## Already checked (do not redo)
- [SEEN] Owner's screenshot of the Phase 07 Today page (desktop, Marathi): one narrow centre column with large empty sides; "Today collected ₹6,720" but the line under it says "Cash ₹0 · UPI ₹0 · Online ₹0", so the parts do not add up; three "Do now" cards; "Inside now 0". The owner said: "this must be more professional; the user should get the overall business here in one go and understand everything."
- [READ] Split bug cause: `TodayController` ~44-55 sends only cash/upi/card/online, and `TodayPage.tsx` ~63 shows only cash, UPI and online. `CashSummaryService::METHODS` = cash, upi, card, bank_transfer, online, other (POS `split` → other). Money taken by card, bank transfer or split is in the total but never shown.
- [SEEN] A "Do now" card "Reorder C4 Original Pre-Workout" shows person-style initials "RP", and its subtitle repeats the title; the lead card's subtitle "Meera Sengupta: New Lead Follow-up" repeats the name. [READ] It is a demo action item from `DatabaseSeeder` ~1198 (stock reorder, not a person); `TodayController` ~150-172 takes `member_name` from the title when no member/lead is joined, and `WorkCard` prints `title` as the subtitle.
- [READ] Data you can reuse instead of writing new maths: `CashSummaryService::forDay($branchId, $date)` (in/out per method and source, `expected_cash`), `FinanceService::gymDues(?branchId)` (membership + store dues, Phase 04B), `OwnerDashboardController` (collections, expenses, POS sales/cost/gross profit, new members, leads and conversion for a period; ~222 lines, read only the parts you need), `WorklistService` types and `action_items`, `attendance/today-stats`.
- [READ] `/business` (the old dashboard) still exists. Leave it; this phase makes it rarely needed.

## Files you may change
Backend: `app/Http/Controllers/Api/TodayController.php`, `app/Services/BusinessSnapshotService.php` (new), one route in `routes/api.php`, `tests/Feature/BusinessSnapshotTest.php` (new), `tests/Feature/TodayTest.php`.
Frontend: `src/pages/today/*` (new files allowed: `BusinessOverview.tsx`, `KpiTile.tsx`, `TrendBadge.tsx`, `MiniBarChart.tsx`, `SectionHeader.tsx`, `useBusinessSnapshot.ts`), locale keys via the script. No changes to the kit itself (if the kit lacks something, build it inside `src/pages/today/` and note it).

## Step 1. Fix what the screenshot shows
- Split line: list every NON-ZERO method in a fixed order (Cash, UPI, Card, Bank, Online, Other); always add up to the total. If only one method, show just that.
- Add "Money out today ₹X" (expenses + refunds) and "Cash in drawer ₹Y" (`expected_cash`) under the strip, small.
- Work cards: icon by type instead of initials when there is no person: `stock` → package icon, `lead_followup` → enquiry icon (name from the lead), `dues_overdue`/membership types → initials. Subtitle = a translated reason built from the type and metadata ("Fee ₹1,500 due since 1 Dec", "Membership ends in 11 days", "Follow up enquiry today", "Stock running low"), never the raw title. Unknown types: show the title once, no subtitle.
- Desktop layout: use the full width (max 1280px) in a grid; no single narrow column (step 3).

## Step 2. Snapshot API
`GET /api/today/business` → `BusinessSnapshotService`, middleware `staff` + `permission:dashboard.owner` (owner and branch_manager). Query param `branch_id` optional (owner may pass `all`; manager only their branches). Cached 60 s per gym+branch. ≤ 25 queries (assert in the test). Dates in Asia/Kolkata. Response (all amounts in rupees, 2 decimals):
```json
{
  "as_of": "2026-12-04T10:15:00+05:30",
  "today": { "in": 6720, "out": 850, "expected_cash": 4100, "vs_same_day_last_week_pct": 12.5, "by_method": {"cash":0,"upi":0,"card":0,"bank_transfer":0,"online":0,"other":0} },
  "month": {
    "collections": 182000, "collections_last_month_same_days": 165000, "collections_last_month_total": 240000,
    "expenses": 61000, "store_sales": 23000, "store_cost": 15400, "store_profit": 7600,
    "profit": 128600,
    "udhar": { "membership": 13000, "store": 7366.56, "total": 20366.56, "overdue": 9000 }
  },
  "members": {
    "active": 312, "new_this_month": 24, "ending_7_days": 18, "expired_30_days_not_renewed": 11,
    "renewal_rate_30d": 78.0, "visits_today": 96, "avg_daily_visits_30d": 104
  },
  "growth": { "enquiries_month": 40, "trials_month": 12, "converted_month": 9, "conversion_pct": 22.5 },
  "store": { "enabled": true, "sales_today": 1200, "low_stock": 4, "expiring_30d": 2 },
  "trend_30d": [ { "date": "2026-11-05", "collections": 5400 } ],
  "branches": [ { "id": 1, "name": "Downtown", "collections_month": 120000, "active_members": 200, "udhar": 12000 } ],
  "headline": { "tone": "good|watch|alert", "key": "today.headline.good", "params": { "amount": 6720, "calls": 3, "udhar": 20366.56 } }
}
```
Definitions (write them as comments in the service; tests check them):
- `profit` = month collections + store_profit − expenses. Label it "Approx. profit" in the UI.
- `collections_last_month_same_days` = last month day 1 to the same day number (fair comparison mid-month).
- `renewal_rate_30d` = of memberships whose end date fell in the last 30 days, the % whose member has a newer membership starting within 15 days of that end. `null` if fewer than 5 ended (show "–").
- `active` = members with a membership valid today (`isValidOn`, Phase 03), not `members.status`.
- `store` block only if the `pos_inventory` module is on; otherwise `{ "enabled": false }`.
- `branches` only for the owner when the gym has more than one branch; branch profit is NOT shown (product cost per branch is not reliable yet).
- `headline.tone`: `alert` if overdue udhar > 20% of month collections or renewal rate < 60; `watch` if collections are behind last month's same days by > 10%; else `good`. The UI turns it into one plain sentence from translations, e.g. "Good day. ₹6,720 collected, 3 people to call, ₹20,366 udhar." (no AI).

## Step 3. The screen (owner and manager; other roles keep today's Today)
Order on phone (single column); on ≥ 1024px a 12-column grid: left 8 columns = sections A, B, C, D; right 4 columns = "Do now" (sticky) and E.
- **Header**: "Today" + date + branch picker (owner: "All branches" option) + "Updated 10:15" + refresh.
- **Headline sentence** (tone colour + icon + words).
- **A. Today**: `HisaabStrip` with today's money, the fixed split, money out, cash in drawer, and a trend badge "▲ 12% vs last Thursday".
- **B. This month**: 4 `KpiTile`s: Collections (with progress bar "68% of last month" and trend vs same days), Expenses, Approx. profit, Udhar (with "₹9,000 overdue"). Tap: Payments, Expenses, Business, Udhar.
- **C. Members**: 6 compact tiles: Active, New this month, Renewal rate, Ending in 7 days, Expired (not renewed), Visits today vs average. Tap opens Members filtered (use existing query params; if a filter is not supported yet, open Members and note it for Phase 08).
- **D. Last 30 days**: `MiniBarChart` (inline SVG, 30 bars, today in red, others ink-muted, a dashed line for the average, tap or hover shows the day's amount; accessible table fallback for screen readers).
- **E. Do now**: the existing work cards (max 5 on phone, 8 on desktop) + "See all".
- **F. Growth and shop** (two small cards side by side): Enquiries → trials → joined with conversion %; Shop sales today, low stock, expiring (only if enabled).
- **G. Branches** (owner, more than one branch): compact table, cards on phone.
Visual rules: section headers (`SectionHeader`: 18px title + one muted line), consistent tile height, generous but even spacing (24px between sections, 12px inside), numbers right-aligned in tables, trend badges always arrow + percent + word ("up"/"down"), green only for good and red only for bad (a rise in expenses is red). No decorative gradients. Skeletons while loading (never zeros), one friendly error card with Retry per section (a failed section must not blank the page).

## Step 4. Tests
`BusinessSnapshotTest`: each definition above with seeded data (two gyms; the other gym never leaks); manager limited to own branch; trainer and front desk get 403; ≤ 25 queries; `profit` maths; `renewal_rate_30d` null below 5; mid-month same-days comparison using `travelTo`; store block hidden when the module is off. Update `TodayTest` only for the new `by_method` keys.

## Done when
- `php artisan test` all pass; `npm run build` (+ i18n check) passes. Paste the result lines.
- Owner, Marathi and English, 375px and 1280px, light and dark: every number on screen is explained by its label, matches its target page (Udhar total = Pending Payments total; month collections = Payments page for the month), and the split adds up to the total. Write the numbers you compared in the report.
- Page loads with one `/api/today` and one `/api/today/business` request.
- If the browser tool is blocked, say so plainly and list what you verified by tests and code.

## Out of scope: write under "Needs follow-up"
Member filters that Members does not support yet (08), the take-fee flow (09), the Money hub (13), branch profit with per-branch product cost, AI summaries.

## Before you finish
1. Paste the real result lines of the tests and the build. Never delete or weaken a test to make it pass.
2. Append to `docs/antigravity/PROGRESS.md`, at most 12 lines: phase 07B, commit, the endpoint and its definitions, numbers compared, test result, Needs follow-up, what you did NOT verify.
3. Stop. Do not start the next phase.
