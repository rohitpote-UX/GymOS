# PHASE 19: Brotli, attendance report speed, Members polish

You are working on **Gym Business OS**, a multi-gym management app for Indian gyms. Laravel 12 API in `backend/`, React 19 + TypeScript + Vite 6 + Tailwind 4 PWA in `frontend/`. Languages: English, Hindi, Marathi. Users include people with little schooling, on cheap Android phones. Windows machine; PHP 8.2, Node 24.

## Rules for this phase
1. Your memory is small (100k tokens). Read only the files named here. Before opening a file check its line count; over 400 lines, grep first and read ranges. Never open composer.lock, package-lock.json, vendor, node_modules, dist, `src/locales/*.json` or seeders in full.
2. Work ONLY on this phase and ONLY in "Files you may change". If another file must change, write it under "Needs follow-up" in your report instead. Exception: a one-line import or route needed to make your new file work.
3. Do not remove any existing feature, route or API field. Add, simplify, or move.
4. "Already checked" facts were verified on 9 Dec 2026 against commit ff6e54c (branch `improve/phase-18`): do not repeat that investigation. [PROVEN] = reproduced by running code. [SEEN] = seen in the running app. [READ] = read in the code, not run. Line numbers marked ~ may have moved: grep for the named code.
5. Tenant safety: every new query on gym data goes through the gym scope. Never take gym_id from the client.
6. Migrations are additive, work on SQLite and MySQL 8, and have a down(). Never run `migrate:fresh` or seeders on the developer's database; tests use in-memory SQLite. Speed work uses a scratch database only.
7. Every new visible text goes through t() with en, hi and mr, added with `node frontend/scripts/i18n.mjs add`.
8. No new dependency. No console errors. Keep it light.
9. Never ask for, print or store real keys or passwords.
10. Look and feel: follow `docs/antigravity/THEME.md` (tokens only, `npm run theme:lint` clean for the files you touch).

## Start
- `git status` must be clean. Phases 17 and 18 are pushed but not merged: `git switch -c improve/phase-19` from `improve/phase-18`.
- Read the Phase 18 entry in `docs/antigravity/PROGRESS.md`. Do not read the other phase files or the review.
- Plan in at most 10 lines, then build in small commits.

## Already checked (do not redo)
- [READ] The web image (`deploy/Dockerfile.web`) is `nginx:1.27-alpine`, which has no brotli module. The build already writes `.br` and `.gz` next to each asset (`deploy/precompress.mjs`); nginx serves only `.gz` (`gzip_static on`). Alpine's own packages `nginx` + `nginx-mod-http-brotli` provide `brotli_static`; Alpine's nginx reads `/etc/nginx/http.d/*.conf` and loads modules from `/etc/nginx/modules/*.conf`. `deploy/nginx.conf` points at `upstream app:9000`, so nginx will not start without a host named `app`.
- [READ] CI (`.github/workflows/ci.yml`) checks `docker compose config` only; it never builds an image. Docker is not installed on this machine.
- [PROVEN] Attendance report (5,006 members / 100k visits, scratch MariaDB 10.4): median 331 ms, p95 398. Biggest SQL: inactive-members sample 92 ms (MariaDB materialises the "no visit in 14 days" NOT EXISTS into a scan of the gym's visits; adding `user_id IS NULL` did not help), peak hours 75 ms, daily trend 14 counts of ~6 ms. A single 14-day GROUP BY was slower (145 ms: MariaDB picks the `branch_id` index for it).
- [SEEN] Members shows "no members added yet" (and "All 0" chips) for a moment before the list arrives. [READ] `pages/members/hooks/useMembers.ts` `fetchMembersPage`: a newer request aborts the older one, but the aborted request's `finally` still sets `loading` false, so `MemberList.tsx` (~66) shows the empty state while the newer request is in flight. Happens under StrictMode and when search/filter changes during a load.
- [SEEN] Front desk on Members gets `GET /api/trainers` 403 in the console. `useMembers.ts` ~127 always fetches it; the route needs `trainers.view`. The error is caught; the trainer list is only used by the Add member sheet.
- [READ] Dashboard best sellers (`DashboardController` ~123) order only by `units_sold`, so products with equal units come back in any order.

## Files you may change
`deploy/Dockerfile.web`, `deploy/nginx.conf`, `.github/workflows/ci.yml`, `backend/app/Http/Controllers/Api/ReportController.php` (attendance only), `DashboardController.php` (best sellers order only), new migrations (indexes only), `frontend/src/pages/members/hooks/useMembers.ts`, `frontend/src/pages/members/MemberList.tsx`, `FilterChips.tsx`, tests.

## Steps
1. Brotli: web image on Alpine's own nginx with `nginx-mod-http-brotli`; config in `http.d`; `brotli_static on` next to `gzip_static on`; keep the healthcheck, the 1-year asset cache, no-cache for sw/index, and the security headers. New CI job: build the web image, run it with `--add-host app:127.0.0.1`, and check `/healthz` is 200 and a hashed asset comes back with `Content-Encoding: br` when asked for br, `gzip` when asked for gzip.
2. Attendance report: make the inactive-members sample and daily trend cheaper (e.g. a per-member probe the planner cannot materialise, or one index that serves the trend). Same JSON before and after (compare with a script). Target p95 < 300 ms on the scratch data; report real numbers either way and stop after two tries.
3. Members loading: only the latest request may end `loading`; the empty state shows only after a load has finished with no rows. Count chips show no number until counts arrive.
4. Members trainers: fetch `/trainers` only when the user has `trainers.view` (owner and super admin always).
5. Best sellers: tie-break by total sales, then product id.

## Done when
CI builds the web image and proves br and gzip; attendance report re-measured with numbers; Members never says "no members" before the first load ends; no `/trainers` 403 for front desk; best sellers order is stable.

## Before you finish
1. `cd backend && php artisan test`, `cd frontend && npm run build`, and `npx playwright test -c e2e`. Paste the real result lines. If something fails, fix it or report it; never delete or weaken a test to pass.
2. Check the changed screens at 375px and 1280px, light and dark, in Marathi.
3. Append to `docs/antigravity/PROGRESS.md`, at most 12 lines: phase, commit, what changed, test result, Needs follow-up, what you did NOT verify.
4. Stop. Do not start the next phase.

## Only a human can do
Push and watch the new CI job (the image build cannot run here). Review the backend files Phase 17 changed outside its list. Merge Phase 17, 18, then 19.
