# PHASE 17: Production setup and final QA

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
- `git status` must be clean (Phase 00 is the only exception). `git switch -c improve/phase-17` from the previous phase's merged work.
- Read `docs/antigravity/PROGRESS.md` (short). Do not read the other phase files or the review.
- Plan in at most 10 lines, then build in small commits.

## Already checked (do not redo)
- [READ] `deploy/docker-compose.yml` builds `deploy/Dockerfile.php`, which does not exist; has no scheduler; exposes MySQL 3306 publicly; has default DB passwords. `nginx.conf` uses upstream 127.0.0.1:9000 (wrong in Docker), a different root path, and has no server for the app (frontend). No CSP. `.env` is git-ignored and not committed: good.
- [READ] Login token is kept in localStorage and also sent as X-Auth-Token; bearer tokens, no cookies. Seeder creates known demo passwords incl. super admin.
- Feature correctness was tested in each phase: do not re-run manual feature tests except the scripted list below.

## Files you may change
`deploy/*`, `.github/workflows/ci.yml` (new), `backend/database/seeders/*` (guard only), `README.md`, `backend/bootstrap/app.php` (trustProxies), `frontend/e2e/*` (new), config files.

## Steps
1. Dockerfile.php (php 8.2-fpm, extensions, opcache, non-root), compose: app, queue, scheduler (`schedule:work`), nginx, mysql (no public port, passwords required), healthchecks; nginx for app + api, gzip/brotli, long cache for hashed assets, no-cache for sw.js/index.html, CSP allowing checkout.razorpay.com. Validate with `docker compose config`; build only if Docker exists, otherwise say it was not built.
2. Demo seeder refuses in production; `app:create-super-admin` command asks for a password. `APP_DEBUG=false` guard. trustProxies limited by env.
3. backup.sh: nightly dump + encryption + 14-day rotation + restore instructions; test restore into a temp DB if MySQL is available.
4. Indexes: EXPLAIN the 10 hottest queries with 5,000 members / 100k attendance seeded in a temp DB; add only indexes that help. Target p95 < 300 ms.
5. CI: backend tests, frontend build + i18n check, bundle budget.
6. Playwright, 12 short journeys (owner, front desk, trainer, member; en + mr; 375px): login, add member, renew with part payment, UPI confirm, WhatsApp receipt, check-in, expired refusal, reminder run, close day, import, member first login, permission refusal.
7. README rewrite to match reality; `docs/RELEASE.md` checklist including things only a human can do (keys, domain, SSL, WhatsApp approval, CA for GST, privacy policy).

## Done when
CI green, e2e green, budget met; report lists anything not executed.

## Before you finish
1. `cd backend && php artisan test` (if you touched backend) and `cd frontend && npm run build` (if you touched frontend). Paste the real result lines. If something fails, fix it or report it; never delete or weaken a test to pass.
2. Check only this phase's screens at 375px and 1280px, light and dark, in Marathi.
3. Append to `docs/antigravity/PROGRESS.md`, at most 12 lines: phase, commit, what changed, new files/services/components and how to use them, test result, Needs follow-up, what you did NOT verify.
4. Stop. Do not start the next phase.
