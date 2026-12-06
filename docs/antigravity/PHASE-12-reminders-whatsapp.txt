# PHASE 12: Reminders that really go out: WhatsApp reminder run, honest statuses, simple rules

You are working on **Gym Business OS**, a multi-gym management app for Indian gyms. Laravel 12 API in `backend/`, React 19 + TypeScript + Vite 6 + Tailwind 4 PWA in `frontend/`. Languages: English, Hindi, Marathi. Users include people with little schooling, on cheap Android phones. Windows machine; PHP 8.2, Node 24.

## Keep it simple
Most gyms have NO WhatsApp Business API. The owner or desk person sends reminders from their own phone. So the main tool is a **Reminder run**: "18 people to message" → one big red button → WhatsApp opens with the text ready → come back → "Sent?" Yes/No → next person. One thumb, about 3 minutes. Rules are on/off switches in plain words. No campaign builder, no charts, no bulk-send tricks. The calm look of Today and Members is the reference.

## Rules for this phase
1. Your memory is small (100k tokens). Read only the files named here. Before opening a file check its line count; over 400 lines, grep first and read ranges. **`ActionCenter.tsx` (947 lines), `WhatsAppAutomation.tsx` (686), `FinanceService.php` (647) and `WorklistService.php` (522) must never be opened whole**: use the maps below. Never open package-lock.json, composer.lock, vendor, node_modules, dist, `src/locales/*.json` (use `node scripts/i18n.mjs`) or seeders in full.
2. Work ONLY on this phase and ONLY in "Files you may change". If another file must change, write it under "Needs follow-up" in your report instead. Exception: a one-line import or route needed to make your new file work.
3. Do not remove any existing feature, route or API field. Template editing, the message log, manual send, Action Center assign/resolve and the webhook keep working.
4. "Already checked" facts were verified on 6 Dec 2026 on branch `improve/phase-11` (commit 21e8e66, Phase 11 done): do not repeat that investigation. [PROVEN] = measured by running code. [SEEN] = seen in the running app. [READ] = read in the code. Line numbers marked ~ may have moved: grep for the named code.
5. Tenant safety: every query through the gym scope; scheduled commands loop gyms with `CurrentGym::run($gym, fn)`; never take gym_id from the client; permissions `whatsapp.view`, `whatsapp.send`, `whatsapp.manage` (and `members.manage` for the "Do not message" switch).
6. Migrations are additive, work on SQLite and MySQL 8, and have a down(). Do NOT alter existing enum columns (SQLite rebuilds the table): add new tables/columns instead. Never run `migrate:fresh` or seeders on the developer's database; tests use in-memory SQLite.
7. Every new visible text goes through t() with en, hi and mr (`node scripts/i18n.mjs add …` or `add-batch`). Message texts are short, polite, spoken Hindi/Marathi, not stiff formal translations.
8. Look and feel: follow `docs/antigravity/THEME.md`: kit components from `src/components/ui`, tokens only, one red main action per screen, green only for "paid / sent", `npm run theme:lint -- --strict` clean for the files you touch.
9. No new dependency. No console errors.
10. Never ask for, print or store real keys or passwords. A per-gym API token, if entered, is stored encrypted (`Crypt::encryptString`) and never returned to the browser (return only `has_token: true`).

## Start
- `git status` must be clean. On `main`, `frontend/src/pages/member/MemberApp.tsx` must exist (Phase 11 merged). If not, stop and say "Phase 11 is not merged".
- `git switch main` and `git switch -c improve/phase-12`.
- Read `docs/antigravity/PROGRESS.md` (short) and `docs/antigravity/THEME.md`.
- Plan in at most 10 lines, then build in small commits (one per step).

## Goal
Every day the gym sends the right reminders (fee due, plan ending, absent, birthday, win-back) in under 5 minutes, from a normal phone. The app never says "sent" unless a person confirmed it or the WhatsApp API said so. The owner sees how much money came in after reminders.

## Already checked (do not redo)
WhatsApp service [READ] (`app/Services/WhatsAppService.php`, 233 lines):
- `defaultTemplates($language)` (~17): keys `welcome`, `payment_receipt`, `renewal_reminder` (vars `member_name, gym_name, days_left, expiry_date`), `attendance`, `trial_booking`, `lead_followup`, … for en/hi/mr. Variable substitution `"{{$key}}"` in PHP produces `{key}` and works: do not "fix" it.
- `dispatchMessage(...)` (~139): reads ONE global `config('services.whatsapp.token')` / `phone_number_id` (~175). With a token it posts free-form text to Meta (only allowed inside the 24 h customer window; business-started reminders need approved templates). **Without a token it still writes the log as `status='sent'` with provider id `WA-SIM-…` and `delivered_at = now()+2s` (~209-228): fake success.** No retry, no queue.
- `whatsapp_logs.status` is `string(30)` (queued, sent, delivered, read, failed) → new values are safe. Webhook `GET|POST /api/whatsapp/webhook` (routes ~64) updates statuses per gym (secured in Phase 2).
Controllers and routes [READ]:
- `WhatsAppController` (234 lines): `templates` (~28), `updateTemplate` (~73), `logs` (~99), `send` (~143), `webhook` (~177). Routes ~515-521 inside `module:whatsapp`: GET templates/logs (`whatsapp.view`), POST send (`whatsapp.send`), PUT templates/{id} (`whatsapp.manage`).
- `FinanceService::sendPaymentReminder` (~370-425): builds a message and creates `PaymentReminder` with `status='sent'` without sending anything. `payment_reminders.status` is an **enum('sent','failed','delivered')** (migration `2026_11_22_000002_…` ~97): do not alter it; record the honest state in the new `reminder_sends` table (Step 1).
- `ActionCenterController` (229 lines): `index` (~26), `store` (~147), `assign` (~186), `resolve` (~208); routes ~206-210 (`/action-center`). `action_items` columns: `type, severity, title, description, reference_type, reference_id, metadata (json), assigned_to_user_id, status (pending|in_progress|resolved|dismissed), due_date, resolved_at, resolved_by_user_id, resolution_notes`.
Worklist [READ] (`app/Services/WorklistService.php`, built nightly by `gym:build-worklist`, `routes/console.php` ~42, Phase 3): creates `action_items` of types `expiring_membership` (~115), `expired_membership` (~198), `absent_member` (~282), `dues_overdue` (~344), `birthday_today` (~400), `lead_followup` (~460); `metadata` already holds `phone`, member name/code and amounts. `MANAGED_TYPES` const (~17). Other scheduled commands: `gym:expire-memberships`, `gym:end-freezes`, `gym:close-open-attendance`, `sanctum:prune-expired`. There is no `app/Jobs` folder and no queue worker set up.
Frontend [READ]:
- `pages/today/WorkCard.tsx` (173 lines): actions take fee → `/counter?member_id&mode=due`, renew → `/counter?…&mode=renew`, remind → a raw `https://wa.me/{phone}?text=` link with the birthday text (~118-125). Nothing is recorded when tapped.
- `pages/ActionCenter.tsx` ("Do list", nav id `action_center`, route `/action-center`): GET `/action-center` (~111), GET `/staff` (~123), assign (~141), resolve (~159), create (~176). Older styling.
- `pages/WhatsAppAutomation.tsx`: GET templates (~88) and logs (~102), POST send (~140); only 14 `t(` calls (mostly English); nothing is automatic.
- Helpers: `lib/whatsapp.ts` (`cleanPhone`, `openWhatsApp(phone, message)`), `lib/upi.ts` (`upiLink`), gym `upi_id` / `upi_payee_name` settings (Phase 09), public receipt `/r/:payment` (Phase 09), `toast` / `confirmSheet` (`components/feedback/feedbackStore`).
- Phase 11: members can have app accounts (`users.member_id`, user `language`). Not needed here except to pick the member's language.

## Files you may change
Backend: new migration (`reminder_sends` table, `reminder_rules` table, `members.do_not_message` bool default false; API-mode settings go in the existing gym `settings` JSON, no new column); `app/Services/WhatsAppService.php`; `app/Http/Controllers/Api/WhatsAppController.php`; new `app/Services/ReminderService.php`; new `app/Http/Controllers/Api/ReminderController.php`; `FinanceService::sendPaymentReminder` only; `ActionCenterController.php`; new `app/Console/Commands/QueueRemindersCommand.php` + one schedule line in `routes/console.php`; new `app/Jobs/SendWhatsAppTemplateJob.php` (API mode only); `routes/api.php`; new `tests/Feature/ReminderRunTest.php`.
Frontend: new `src/features/reminders/` (`ReminderRun.tsx`, `ReminderRules.tsx`, `MessagePreview.tsx`, `useReminderRun.ts`, `messages.ts`); `src/pages/WhatsAppAutomation.tsx` → thin page with tabs (Run · Rules · Messages · History) reusing the old template editor/log parts (split into `src/pages/whatsapp/` if a file goes over 350 lines); `src/pages/ActionCenter.tsx` (Step 6 only); `src/pages/today/WorkCard.tsx` (route "remind" through the run); `src/pages/members/MemberProfile.tsx` (one "Do not message" switch only); `src/App.tsx` (routes); `src/lib/whatsapp.ts` (add helpers only); locale keys via the script.

## Step 1. Honest statuses (backend first)
- New table `reminder_sends`: `id, gym_id, branch_id, member_id (nullable), lead_id (nullable), rule_key (string 40: due_before, due_today, due_after, plan_ending, plan_ended, winback, absent, birthday, new_member, manual), phone, language, message (text), channel (wa_link|api), status (string 20: opened|confirmed|skipped|wrong_number|later|queued|sent|delivered|read|failed|simulated), action_item_id (nullable), whatsapp_log_id (nullable), amount_due (decimal nullable), sent_by_user_id, opened_at, confirmed_at, timestamps`; indexes `(gym_id, member_id, created_at)` and `(gym_id, status, created_at)`.
- `WhatsAppService::dispatchMessage`: with no API configured it must NOT write `sent`/`delivered`. It returns `{ mode: 'link', wa_url }`; a log row, if written, is `opened`. Keep the API path but mark `queued` until Meta returns an id (`sent`); the webhook moves it to delivered/read/failed.
- One-off data fix inside the migration `up()`: `whatsapp_logs` rows with `provider_message_id LIKE 'WA-SIM-%'` → `status='simulated'`, `delivered_at=null`. Counts and reports exclude `simulated`.
- `FinanceService::sendPaymentReminder`: create a `reminder_sends` row (`rule_key=manual`, `status=opened`, `channel=wa_link`) and return `wa_url`. Create the old `PaymentReminder` row only after staff confirm "Yes, sent" (state in PROGRESS what you did).

## Step 2. Reminder rules (plain words, on/off)
- `reminder_rules` table (per gym, one row per rule): `gym_id, rule_key, enabled bool, days (json array of ints), quiet_start '09:00', quiet_end '20:00', updated_by_user_id, timestamps`. Defaults created on first read (no seeder):
  - Fee due: 1 day before, on the day, 3 and 7 days after (`due_before`, `due_today`, `due_after`).
  - Plan ending: 7, 3, 1 days before (`plan_ending`); on the end day (`plan_ended`).
  - Win back: 3, 7, 15 days after the end if not renewed (`winback`).
  - Absent: 7 days with no visit, active members only (`absent`).
  - Birthday (`birthday`); new member day 3, "How was your first week?" (`new_member`).
- `ReminderService::buildRun(Gym, ?branchId, date)` returns today's list: ONE row per person (highest priority wins: due > plan_ended > plan_ending > winback > absent > new_member > birthday) with `rule_key`, member, phone, language, rendered `message`, `amount_due`, `days_left`. Excluded: `do_not_message`, no valid 10-digit phone, anyone with an opened/confirmed/sent/delivered/read reminder in the last 3 days, paid in full since the rule fired, already renewed, frozen.
- Quiet hours: the free run is available anytime. API-mode sends are only queued between `quiet_start` and `quiet_end` (IST); the UI says "Messages go between 9 am and 8 pm".
- `QueueRemindersCommand` (`gym:queue-reminders`, daily 08:45 IST in `routes/console.php`): per gym, if API mode is on, queue today's list as `SendWhatsAppTemplateJob`s; in free mode only pre-compute the count (cache 15 min). Idempotent: running twice creates no duplicates.

## Step 3. Reminder run (free mode, the main screen)
- API: `GET /api/reminders/run?branch_id=` → `{ total, done_today, items: [...] }` (≤ 8 queries for 200 members); `POST /api/reminders/open` `{ member_id, rule_key }` (creates `reminder_sends` as `opened`, returns `{ id, wa_url }` with `encodeURIComponent` text); `POST /api/reminders/{id}/result` `{ result: confirmed|skipped|wrong_number|later }`. `wrong_number` creates an action item "Fix phone number" for that member. Permission `whatsapp.send`.
- `ReminderRun.tsx`: header "18 people to message today" + progress bar; current card: photo or initial, name, reason in plain words ("Fee ₹1,500 due since 3 days", "Plan ends in 3 days", "Not seen for 9 days"), message preview (editable for this one send, not saved), big red **Open WhatsApp**. When the user comes back (`visibilitychange`), a bottom sheet asks "Did you send it?" → **Yes, sent** / **No, skip** / **Wrong number** / **Later**; then the next card opens by itself. Progress is kept on the server and in `localStorage` per day, so closing the app and coming back resumes.
- Finish screen: "Done. 16 sent, 2 skipped." Nothing else.
- Today: the existing "remind" action in `WorkCard.tsx` opens the run at that person (so it is recorded) instead of a raw wa.me link.

## Step 4. Messages (templates)
- Messages tab: one card per rule with its text in the gym's 3 languages, a live preview with a sample ("Rahul", ₹1,500, a date), **Save** and **Reset to default**. Variables are chips the user taps to insert: `{member_name}`, `{gym_name}`, `{amount}`, `{due_date}`, `{days_left}`, `{expiry_date}`, `{pay_link}`. Warn before saving a text that lost a variable the rule needs.
- Add default texts (short, polite, ≤ 300 characters) for `due_before`, `due_today`, `due_after`, `plan_ending`, `plan_ended`, `winback`, `absent`, `birthday`, `new_member` to `defaultTemplates()` in en/hi/mr. If the gym has `upi_id`, `{pay_link}` becomes a `upi://pay?…` link (from the same rules as `lib/upi.ts`) plus "or pay at the desk"; otherwise that line is dropped.
- Language: member's app user language (Phase 11) if set, else gym default.

## Step 5. API mode (optional, hidden when not set up)
- Settings card in the WhatsApp page (owner, `whatsapp.manage`): "Use WhatsApp Business API" switch, phone number id, access token (write-only, encrypted in gym `settings`), and an approved template name per rule (Meta templates with numbered parameters). Without token + phone id API mode stays off and the run screen does not mention it.
- `SendWhatsAppTemplateJob`: sends the approved template with parameters, retries 3× with backoff, rate limit 20/min per gym, writes `reminder_sends` and `whatsapp_logs` honestly. Works with `QUEUE_CONNECTION=database` or `sync`; write in PROGRESS that production needs `php artisan queue:work` (or `schedule:run` cron) for API mode.
- Anyone whose API send failed shows up in the free-mode run instead.

## Step 6. Do list = the same people (Action Center)
- Each item gets three quick results: **Done**, **Later** (due date +1 day), **Wrong number**; each writes `resolution_notes` and, for reminder types, a `reminder_sends` row. Filters as chips: All · Fees · Plans ending · Absent · Leads. Assign/resolve/create keep working. Restyle only the list rows and the filters with the kit (do not rebuild the whole page; new files ≤ 400 lines).
- One honest number on top of the run screen and the Do list: **"₹ received within 7 days of a reminder, this month"** = sum of this gym's payments by members who had a confirmed/sent reminder in the 7 days before the payment. Use exactly that label (it does not claim the reminder caused it).

## Step 7. Do not message
- `members.do_not_message` switch on the member profile ("Do not send reminders to this person"), `members.manage` only. Respected by the run, the API job and Do list reminders. Payment receipts after a payment are still allowed.

## Tests (`tests/Feature/ReminderRunTest.php`)
- No API token → no path produces `sent`/`delivered`; `WA-SIM-` rows become `simulated` and are excluded from counts.
- Run list: a due member appears with a due rule; a paid member is skipped; frozen skipped; `do_not_message` skipped; messaged 2 days ago skipped, 4 days ago included.
- Priority: fee due AND plan ending → appears once, with the due rule.
- Results: open → confirmed; `wrong_number` creates a "Fix phone number" action item; `later` keeps them for tomorrow.
- Quiet hours: API mode at 21:00 IST queues nothing; at 10:00 it queues the list; running the command twice creates no duplicates.
- Two gyms isolated: gym B's members never in gym A's run; gym A's user cannot post a result for gym B's reminder (404).
- "₹ received within 7 days" sums only qualifying payments of this gym.

## Done when
No code path reports "sent" without an API success or a staff "Yes, sent". A desk person can finish a 15-person run in about 3 minutes at 360px in Marathi. Rules and messages can be edited without English. The tests above pass.

## Before you finish
1. `cd backend && php artisan test` and `cd frontend && npm run build`. Paste the real result lines. If something fails, fix it or report it; never delete or weaken a test to pass.
2. `npm run theme:lint -- --strict` and `node src/theme/contrast.mjs`.
3. Check only this phase's screens (Reminder run, Rules, Messages, History, Do list rows, member "Do not message") at 375px and 1280px, light and dark, in Marathi, on a scratch copy of the database (never the developer's real DB).
4. Append to `docs/antigravity/PROGRESS.md`, at most 12 lines: phase, commits, what changed, new endpoints/components and how to use them, test result, Needs follow-up, what you did NOT verify.
5. Stop. Do not start the next phase.
