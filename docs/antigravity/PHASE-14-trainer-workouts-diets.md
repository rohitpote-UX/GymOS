# PHASE 14: Trainer: fast plans from templates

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
- `git status` must be clean (Phase 00 is the only exception). `git switch -c improve/phase-14` from the previous phase's merged work.
- Read `docs/antigravity/PROGRESS.md` (short). Do not read the other phase files or the review.
- Plan in at most 10 lines, then build in small commits.

## Already checked (do not redo)
- `WorkoutPlans.tsx` 1,381 lines and `DietPlans.tsx` 1,495 lines, both 0 t() calls, 12 alert/confirm uses. `TrainerPortal.tsx` 951. Backend behaviour covered by `WorkoutDietAndProgressTest` and passes: do not change API contracts.
- Exercise and food libraries and templates exist (system + gym scope). Exercise videos work with fallback logic (`ExerciseVideoResolverService`, tested): do not touch.
- [READ] A trainer must build plans exercise by exercise; nothing copies a template to many members at once. `POST /workout-plans/{id}/duplicate` exists.

## Files you may change
`TrainerPortal.tsx`, `WorkoutPlans.tsx`, `DietPlans.tsx`, `ExerciseLibrary.tsx`, `Trainers.tsx` → folders, `WorkoutPlanController.php`/`DietPlanController.php` (add bulk-assign only), seeders for templates (additive), tests.

## Steps
1. Split mechanically, commit.
2. My members: list with "No plan", "Plan ending", "Absent", "Not progressing" chips; tap → one page: today's workout, last weights, diet, progress, quick log (weight/waist).
3. Assign in 3 taps: choose goal (Lose fat, Gain, Strength, Beginner, Women, Senior) → level/days → preview → Assign (to one or many). Editing is optional, not required. Bulk assign max 50, trainer only own members.
4. Diet: Indian templates (veg, egg, non-veg, Jain, budget) with household units (katori, roti, glass). Replace item with a similar one in 1 tap. Macros shown small.
5. Library: search, muscle picture filter, video opens only on tap (no autoload), saved favourites.
6. PT sessions: today list, "Done" button, remaining sessions, commission this month (owner sees all).
7. Safety note shown: general fitness guidance, medical conditions need a doctor.

## Done when
New member gets a workout + diet in < 1 minute. Files ≤ 350 lines. Strings translated. Existing tests pass.

## Before you finish
1. `cd backend && php artisan test` (if you touched backend) and `cd frontend && npm run build` (if you touched frontend). Paste the real result lines. If something fails, fix it or report it; never delete or weaken a test to pass.
2. Check only this phase's screens at 375px and 1280px, light and dark, in Marathi.
3. Append to `docs/antigravity/PROGRESS.md`, at most 12 lines: phase, commit, what changed, new files/services/components and how to use them, test result, Needs follow-up, what you did NOT verify.
4. Stop. Do not start the next phase.
