# Gym Business OS

Software for Indian gyms: members, fees and baaki (dues), hazri (attendance), reminders on
WhatsApp, shop and stock, trainers, and the money report — on a cheap Android phone, in
English, Hindi and Marathi. One server runs many gyms; each gym sees only its own data.

- **Backend:** Laravel 12 API (`backend/`), PHP 8.2, MySQL 8 in production, SQLite for development and tests.
- **Frontend:** React 19 + TypeScript + Vite 6 + Tailwind 4 PWA (`frontend/`), installable, works on slow networks.
- **Payments:** UPI QR and cash at the counter; Razorpay for online checkout and app plans.
- **Look and words:** `docs/antigravity/THEME.md` (design tokens), `docs/WORDS.md` (plain words in 3 languages).

## What is in the app

| Who | Main screens |
|---|---|
| Owner | Today, business numbers, money in/out, baaki, reports, reminders, staff, plans, settings, import from register, first-run setup |
| Front desk | Counter (take fee, renew, part payment, UPI confirm, WhatsApp receipt), check-in, add member, close day |
| Trainer | My members, PT today, give workout/diet plans, exercise library |
| Member | App link on WhatsApp → set PIN → pass, today's workout and diet, payments, progress |
| Super admin | All gyms, app plans, suspend, sign in as a gym to help |

Rules that hold everywhere:
- Every gym table has `gym_id`; queries go through the gym scope (`BelongsToGym`, `CurrentGym`). The gym is never taken from the request body.
- Staff permissions are checked on the server (`permission:` middleware) and hidden in the app.
- Every screen text goes through `t()` with en, hi and mr (`node frontend/scripts/i18n.mjs check`).

## Run it on your computer

Needs PHP 8.2 (with sqlite, bcmath, intl, gd, zip), Composer, Node 24.

```bash
cd backend
composer install
cp .env.example .env && php artisan key:generate
touch database/database.sqlite
php artisan migrate --seed          # demo gym "IronCore Fitness"; local only
php artisan serve                   # http://127.0.0.1:8000

cd ../frontend
npm ci
npm run dev                         # http://localhost:5173 (proxies /api to :8000)
```

Demo logins (owner, manager, reception, trainer, super admin) are created by
`backend/database/seeders/DatabaseSeeder.php`. They have well-known passwords, so the seeder
**refuses to run when `APP_ENV=production`**.

## Checks

| Command | What it checks |
|---|---|
| `cd backend && php artisan test` | API, money rules, permissions, gym isolation (in-memory SQLite) |
| `cd frontend && npm run build` | translation keys, TypeScript, production build |
| `cd frontend && npm run theme:lint -- --strict` | only theme tokens, no stray colours |
| `cd frontend && npm run a11y` | axe + tap size on the main screens (needs a local server and a seeded login) |
| `cd frontend && npx playwright test -c e2e` | 12 journeys (owner, front desk, trainer, member; en + mr; 375 px) on the production build |
| `node deploy/bundle-budget.mjs frontend/dist` | first load ≤ 230 KB gzip, any chunk ≤ 100 KB, all ≤ 720 KB |

The end-to-end run starts its own backend on port 8021 with its own database
(`frontend/e2e/.tmp/e2e.sqlite`, random passwords) and the built app on 5190; it never
touches your database or servers. GitHub Actions runs all of the above (`.github/workflows/ci.yml`).

## Scheduled jobs

`php artisan schedule:work` (the `scheduler` container in production) runs, in India time:

| Time | Command | Does |
|---|---|---|
| daily | `sanctum:prune-expired` | removes old login tokens |
| 00:05 | `gym:expire-memberships` | marks ended plans |
| 00:10 | `gym:end-freezes` | ends finished freezes |
| 00:15 | `gym:close-open-attendance` | closes forgotten check-ins |
| 06:00 | `gym:build-worklist` | today's "do now" list |
| 06:00 | `gym:draft-recurring-expenses` | drafts rent, salary and other repeat kharcha when due |
| 08:45 | `gym:queue-reminders` | reminders for fees and ending plans |

One-off tools: `app:create-super-admin`, `gym:sync-fitness-library`, `gym:recalculate-dues`,
`gym:backfill-invoices --apply`, `members:move-photos-to-storage --apply`, `app:shift-utc-to-ist --apply`
(the `--apply` ones are dry runs without the flag).

## Production

Docker stack in `deploy/`: `app` (php-fpm), `queue`, `scheduler`, `web` (nginx serving the
app and `/api`), `mysql` (no public port). Encrypted nightly backups with `deploy/backup.sh`,
restore with `deploy/restore.sh`. Step-by-step: **`docs/RELEASE.md`**.

## Folders

```
backend/    Laravel API: app/Http/Controllers/Api, app/Services, app/Models, database/migrations, tests/Feature
frontend/   React PWA: src/pages (screens), src/features (counter, import, help, onboarding, ...),
            src/components/ui (kit), src/locales (en/hi/mr), e2e (Playwright journeys)
deploy/     Dockerfiles, compose, nginx, backup/restore, CSP and bundle checks
docs/       RELEASE.md, WORDS.md, antigravity/ (phase plans, THEME.md, PROGRESS.md)
```
