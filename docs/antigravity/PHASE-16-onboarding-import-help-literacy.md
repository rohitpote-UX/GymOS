# PHASE 16: Onboarding, register import, help, literacy and language sweep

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
- `git status` must be clean (Phase 00 is the only exception). `git switch -c improve/phase-16` from the previous phase's merged work.
- Read `docs/antigravity/PROGRESS.md` (short). Do not read the other phase files or the review.
- Plan in at most 10 lines, then build in small commits.

## Already checked (do not redo)
- [READ] There is no way to import existing members; a gym with 300 members must type each one. (Only exercises have bulk import.)
- `node frontend/scripts/i18n.mjs check` (Phase 5) lists untranslated keys. Phases 7-15 translated their own pages.

## Files you may change
`src/features/import/*`, `src/features/onboarding/*`, `src/features/help/*`, `MemberImportController.php` + route (permission members.manage, owner/manager), migrations, seeders (demo only), any page ONLY to replace a hardcoded string or a tiny font/tap target found by the checks.

## Steps
1. Import: paste from Excel / upload CSV or XLSX-as-CSV → auto-detect columns (name, phone, plan, start, end, paid, due) → preview with red/green rows → import. Server validates, dry-run by default, 500 rows per batch, idempotent by phone, undo the whole batch for 24 h if untouched. Uses MembershipSaleService in "opening balance" mode (does not count as today's collection).
2. First-run (3 screens): gym name + logo, price plans (tap to accept ready-made), UPI id. Then Import / Add one / Try with sample data (removable in one tap).
3. Help: "?" on every main screen → 3-picture steps + 🔊 read aloud (`speechSynthesis` in hi-IN/mr-IN/en-IN; hide if no voice). WhatsApp support button.
4. Voice input for search and name (Web Speech, feature-detected).
5. Sweep with scripts, not by reading pages: (a) hardcoded JSX text; (b) `text-[8-11px]`; (c) controls < 44px via a small Playwright/axe script on main routes in hi and mr; (d) leftover alert/confirm; (e) #hex in tsx → tokens. Fix by file, commit per folder.
6. Word list `docs/WORDS.md`: plain words used everywhere (Udhar/बाकी, Fee/फी, Hazri…). Replace "athlete", "facility overheads", "dispatch", "ledger", "executive", "triage" etc. in en/hi/mr. Ask a native speaker to review; mark unsure ones.

## Done when
300-row import in < 2 min with errors explained; i18n check clean; text ≥ 13px; axe no serious issues on 12 main screens in Marathi.

## Before you finish
1. `cd backend && php artisan test` (if you touched backend) and `cd frontend && npm run build` (if you touched frontend). Paste the real result lines. If something fails, fix it or report it; never delete or weaken a test to pass.
2. Check only this phase's screens at 375px and 1280px, light and dark, in Marathi.
3. Append to `docs/antigravity/PROGRESS.md`, at most 12 lines: phase, commit, what changed, new files/services/components and how to use them, test result, Needs follow-up, what you did NOT verify.
4. Stop. Do not start the next phase.
