# PHASE 20: Launch readiness — tests on MySQL, full stack in CI

You are working on **Gym Business OS**, a multi-gym management app for Indian gyms. Laravel 12 API in `backend/`, React 19 + TypeScript + Vite 6 + Tailwind 4 PWA in `frontend/`. Languages: English, Hindi, Marathi. Windows machine; PHP 8.2, Node 24.

## Rules for this phase
1. Your memory is small (100k tokens). Read only the files named here. Before opening a file check its line count; over 400 lines, grep first and read ranges. Never open composer.lock, package-lock.json, vendor, node_modules, dist, `src/locales/*.json` or seeders in full.
2. Work ONLY on this phase and ONLY in "Files you may change". If another file must change to fix a MySQL-only failure, change it and list it under "Files outside the list" in your report.
3. Do not remove any existing feature, route or API field. Never delete or weaken a test to make it pass on MySQL.
4. "Already checked" facts were verified on 9 Dec 2026 against commit 1b15c12 (branch `improve/phase-19`). [PROVEN] = reproduced by running code. [READ] = read in the code, not run.
5. Tenant safety: every query on gym data goes through the gym scope. Never take gym_id from the client.
6. Migrations are additive, work on SQLite and MySQL 8, and have a down(). Never run `migrate:fresh` or seeders on the developer's database. MySQL test runs use a throwaway database only.
7. No new dependency. Never ask for, print or store real keys or passwords; CI uses throwaway values.

## Start
- `git status` must be clean. Phases 17–19 are pushed but not merged: `git switch -c improve/phase-20` from `improve/phase-19`.
- Read the Phase 19 entry in `docs/antigravity/PROGRESS.md`.
- Plan in at most 10 lines, then build in small commits.

## Already checked (do not redo)
- [READ] `backend/phpunit.xml` runs every test on in-memory SQLite. Production (`deploy/docker-compose.yml`) is MySQL 8.0 with `--default-time-zone=+05:30`. SQLite hid at least one bug before (global search 500 on MySQL, Phase 17), so the suite has never proven the app on the real database.
- [READ] CI (`.github/workflows/ci.yml`) has jobs backend (SQLite), frontend, deploy-config (`docker compose config` only), web-image (builds the web image, checks br/gzip), e2e (SQLite). Nothing builds `deploy/Dockerfile.php` or starts the stack.
- [PROVEN] Docker is not installed on this machine; a scratch MariaDB 10.4 (XAMPP) is available for local MySQL-family runs.

## Files you may change
`.github/workflows/ci.yml`, `backend/phpunit.xml` (comments only), `deploy/*` (only if the stack smoke test shows a real problem), `backend/tests/*`, any backend file needed to fix a failure that only happens on MySQL/MariaDB (report each).

## Steps
1. Run the whole backend suite against a throwaway MariaDB database here (`DB_CONNECTION=mysql` etc. from the shell; phpunit.xml values do not override real env vars). Fix every failure in the app code, not in the test. Re-run until green; also re-run on SQLite.
2. CI job `backend-mysql`: same suite on a `mysql:8.0` service container (utf8mb4, `--default-time-zone=+05:30` like production).
3. CI job `stack-smoke`: build the app and web images with compose, start mysql + app + web with throwaway passwords and keys, run `php artisan migrate --force` in the app container, then check through nginx: `/healthz` 200, `/up` 200 (Laravel via php-fpm), `/api/me` 401 JSON (API reachable, auth enforced), `/` returns the app shell, a hashed asset returns `Content-Encoding: br`. Print container logs on failure. Tear down.
4. Report what failed on MySQL and why.

## Done when
Backend suite green on SQLite and on MariaDB here; CI has `backend-mysql` and `stack-smoke` jobs; every MySQL-only fix has a test that would catch it.

## Before you finish
1. `php artisan test` (SQLite and MariaDB), `npm run build`, `npx playwright test -c e2e`. Paste the real result lines.
2. Append to `docs/antigravity/PROGRESS.md`, at most 12 lines: what changed, what failed on MySQL, test results, Needs follow-up, what you did NOT verify (the new CI jobs run only on push).
3. Stop. Do not start the next phase.

## Only a human can do
Push and watch `backend-mysql` and `stack-smoke` on GitHub. Merge Phase 17, 18, 19, then 20.
