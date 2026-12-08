# Release checklist — Gym Business OS

Work through it top to bottom on every first install. On later releases, do sections 3, 5 and 8.
Boxes marked **(human)** need a person with the right account, document or signature; no
script can do them.

## 1. Server and domain

- [ ] **(human)** A Linux server (2 vCPU / 4 GB is enough for ~20 gyms) with Docker Engine and the compose plugin.
- [ ] **(human)** Buy the domain and point an `A` record (e.g. `app.yourgym.in`) to the server.
- [ ] **(human)** TLS: put a proxy in front (Caddy, nginx + certbot, or Cloudflare). It ends HTTPS and forwards to `127.0.0.1:8080` (`WEB_PORT`), and sends `X-Forwarded-Proto: https`. Check the certificate auto-renews.
- [ ] Firewall: open only 22, 80 and 443. MySQL has no published port; keep it that way.

## 2. Secrets (never commit, never paste in chat or tickets)

- [ ] `cp deploy/.env.example deploy/.env` and set `DB_PASSWORD`, `DB_ROOT_PASSWORD` (`openssl rand -base64 24`). Compose refuses to start without them.
- [ ] `cp deploy/app.env.example deploy/app.env`, then set:
  - `APP_URL=https://<your domain>` (member app links and receipts use it).
  - `APP_KEY` (see step 3), `APP_ENV=production`, `APP_DEBUG=false`. In production the app forces debug off and the container refuses to start with debug on.
  - `TRUSTED_PROXIES` = the IP/range your TLS proxy connects from (default `172.16.0.0/12` is the Docker bridge). Empty means trust none. Older installs trusted every proxy (`*`); that is no longer the default.
  - `PAYMENTS_FAKE=false`.
- [ ] `chmod 600 deploy/.env deploy/app.env`.

## 3. Start and set up

```bash
docker compose -f deploy/docker-compose.yml build
docker compose -f deploy/docker-compose.yml run --rm app php artisan key:generate --show   # paste into APP_KEY
docker compose -f deploy/docker-compose.yml up -d
docker compose -f deploy/docker-compose.yml exec app php artisan migrate --force
docker compose -f deploy/docker-compose.yml exec app php artisan gym:sync-fitness-library
docker compose -f deploy/docker-compose.yml exec app php artisan app:create-super-admin    # asks for the password
```

- [ ] Do **not** run `db:seed` in production: the demo seeder refuses, by design.
- [ ] `docker compose ps` shows all six services `healthy`/`running`.
- [ ] Open `https://<domain>/up` → 200, then sign in as super admin and create the first gym.

## 4. Payments — Razorpay (human)

- [ ] **(human)** Finish Razorpay KYC and switch the account to live mode.
- [ ] **(human)** Create live API keys → `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` in `deploy/app.env`.
- [ ] **(human)** Add webhooks with a secret (`RAZORPAY_WEBHOOK_SECRET`):
  - App plans: `https://<domain>/api/webhooks/razorpay/platform`
  - Each gym's own account: `https://<domain>/api/webhooks/razorpay/gym/<gym-slug>`
  - Visitor passes: `https://<domain>/api/webhooks/razorpay/visitor-pass`
- [ ] Make one ₹1 live payment and refund it; check it shows in Money and on the receipt.
- [ ] CSP already allows `checkout.razorpay.com`; if checkout is blank, look at the browser console for a CSP block.

## 5. WhatsApp (human)

Until this is done, reminders and receipts open `wa.me` links on the desk phone (works today, no approval needed).

- [ ] **(human)** Meta Business verification for the business that will send messages.
- [ ] **(human)** WhatsApp Business number, permanent access token → `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_APP_SECRET`.
- [ ] **(human)** Webhook URL `https://<domain>/api/whatsapp/webhook`, verify token = `WHATSAPP_WEBHOOK_VERIFY_TOKEN`.
- [ ] **(human)** Get the message templates (fee due, plan ending, receipt, welcome) approved in English, Hindi and Marathi.
- [ ] Send the in-app "Send Test Message" from Reminders.
- [ ] Optional: set `VITE_SUPPORT_WHATSAPP` in `deploy/.env` (support number in the help sheet) and rebuild `web`.

## 6. Tax and legal (human)

- [ ] **(human)** A Chartered Accountant checks the GST invoice format (GSTIN, HSN/SAC 999723 for gym services, place of supply, CGST/SGST vs IGST) and the numbering before gyms issue tax invoices.
- [ ] **(human)** Privacy policy and terms (member phone numbers, photos, body measurements, attendance) published on the domain and linked in the app and on WhatsApp templates. Follow the DPDP Act 2023: purpose, consent, deletion on request, contact for grievances.
- [ ] **(human)** Each gym owner agrees to the terms before going live.

## 7. Backups

- [ ] Create the passphrase file: `openssl rand -base64 32 > /root/.gymos-backup-pass && chmod 600 /root/.gymos-backup-pass`.
- [ ] **(human)** Store a copy of the passphrase **off the server** (password manager). Without it the backups cannot be opened.
- [ ] Cron, nightly 02:30: `30 2 * * * cd /opt/gymos && ./deploy/backup.sh >> /var/log/gymos-backup.log 2>&1`
- [ ] **(human)** Copy `BACKUP_DIR` off the server every night (rclone/rsync to another provider). 14 days are kept locally.
- [ ] Monthly restore drill into a scratch DB — never the live one:
  `RESTORE_DB=gymos_restore_test ./deploy/restore.sh /var/backups/gymos/<date>` then count members and payments.

## 8. Every release

- [ ] CI green on the branch: backend tests, build + i18n, theme lint, bundle budget, CSP hash, compose config, e2e journeys.
- [ ] `./deploy/backup.sh` just before deploying.
- [ ] `git pull && docker compose -f deploy/docker-compose.yml build && docker compose -f deploy/docker-compose.yml up -d`
- [ ] `docker compose ... exec app php artisan migrate --force`
- [ ] Smoke test on a phone: sign in, check-in, take ₹1 cash and undo it, open Reminders.
- [ ] Watch `docker compose logs -f app queue` for 10 minutes.

## 9. Not yet verified by the team

- The Docker images have not been built on a real server yet (no Docker on the dev machine); CI checks the compose file only.
- `backup.sh` was tested in direct mode against MariaDB 10.4; test docker mode on the first server.
- Brotli is not enabled (stock nginx image); gzip is.
