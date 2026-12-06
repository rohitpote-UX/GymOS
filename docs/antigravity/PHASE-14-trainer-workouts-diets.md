# PHASE 14: Trainer: my members, plans from templates in 3 taps, Indian diets, PT sessions

You are working on **Gym Business OS**, a multi-gym management app for Indian gyms. Laravel 12 API in `backend/`, React 19 + TypeScript + Vite 6 + Tailwind 4 PWA in `frontend/`. Languages: English, Hindi, Marathi. Users include people with little schooling, on cheap Android phones. Windows machine; PHP 8.2, Node 24.

## Keep it simple
A trainer is on the gym floor with a phone in one hand. They need: "who are my members, who has no plan, give this new member a plan, mark today's PT session done". A new member must get a workout + diet in under 1 minute by picking a ready template; editing exercises is optional, never required. Big rows, plain words (Lose fat, Gain weight, Strength, Beginner), Indian food in household units (katori, roti, glass). The calm look of Today and Members is the reference. Do NOT add new fitness features beyond the steps below.

## Rules for this phase
1. Your memory is small (100k tokens). Read only the files named here. Before opening a file check its line count; over 400 lines, grep first and read ranges. **`DietPlans.tsx` (1,495 lines), `WorkoutPlans.tsx` (1,381), `TrainerPortal.tsx` (962), `ExerciseLibrary.tsx` (828), `Trainers.tsx` (769) and `TrainerPortalController.php` (409) must never be opened whole**: use the maps below. Never open package-lock.json, composer.lock, vendor, node_modules, dist, `src/locales/*.json` (use `node scripts/i18n.mjs`) or seeders in full (grep them).
2. Work ONLY on this phase and ONLY in "Files you may change". If another file must change, write it under "Needs follow-up" in your report instead. Exception: a one-line import or route needed to make your new file work.
3. Do not remove any existing feature, route or API field. Plan create/edit/duplicate/status, custom exercises and foods, exercise video upload/restore, library settings, trainer performance report and the member portal workout/diet screens keep working. API contracts stay the same (only additions); `WorkoutDietAndProgressTest` (7 tests) must pass unchanged.
4. "Already checked" facts were verified on 6 Dec 2026 on branch `improve/phase-13` (commit b90c753, Phase 13 done): do not repeat that investigation. [PROVEN] = measured by running code. [SEEN] = seen in the running app. [READ] = read in the code. Line numbers marked ~ may have moved: grep for the named code.
5. Tenant safety: every query through the gym scope; never take gym_id from the client; a trainer may only act on members where `members.assigned_trainer_id = trainer.id` (owner/manager may act on any member of their gym). Permissions as wired: `workouts.manage`, `diet.manage`, `trainers.view`, `trainers.manage`.
6. Migrations are additive, work on SQLite and MySQL 8, and have a down(). Never run `migrate:fresh` or seeders on the developer's database; tests use in-memory SQLite.
7. Every new visible text goes through t() with en, hi and mr (`node scripts/i18n.mjs add …` or `add-batch`). Exercise and food NAMES stay as stored (system names are English); add a `name_hi`/`name_mr` only for the new Indian foods you add (Step 4).
8. Look and feel: follow `docs/antigravity/THEME.md`: kit components from `src/components/ui`, tokens only, one red main action per screen, green only for "done / paid", `npm run theme:lint -- --strict` clean for the files you touch. `alert()`/`confirm()` → `toast` / `confirmSheet`.
9. No new dependency. No console errors. Videos load only when tapped (no autoplay, no preloading thumbnails from YouTube on lists).
10. Health safety: never give medical advice. Show one short line on plan screens: "General fitness guidance. If you have a health problem, ask a doctor first."

## Start
- `git status` must be clean. On `main`, `frontend/src/pages/money/MoneyHome.tsx` must exist (Phase 13 merged). If not, stop and say "Phase 13 is not merged".
- `git switch main` and `git switch -c improve/phase-14`.
- Read `docs/antigravity/PROGRESS.md` (short) and `docs/antigravity/THEME.md`.
- Plan in at most 10 lines, then build in small commits (one per step). Step 1 is a mechanical split with no behaviour change.

## Goal
A trainer opens the app, sees "My members: 3 have no plan", taps one member, picks "Lose fat · Beginner · 4 days" and "Veg · Budget", taps Assign: done in under a minute. PT sessions are marked done with one tap. Owners see the same screens for all trainers.

## Already checked (do not redo)
Pages [READ] (all have few t() calls and native dialogs):
- `pages/TrainerPortal.tsx` (962 lines, 33 `t(`, 4 alert/confirm): loads 4 at once (~132-135): `/trainer-portal/dashboard`, `/members`, `/sessions`, `/fitness-overview`; actions: complete session (~170), assign workout (~191), log progress (~234), assign diet (~260).
- `pages/WorkoutPlans.tsx` (1,381 lines, 22 `t(`, 6 alert/confirm): loads `/workout-plans`, `/exercises`, `/workout-templates`, `/members?per_page=100` at once (~191-194); duplicate (~257), save PUT/POST (~351-354), create custom exercise (~372).
- `pages/DietPlans.tsx` (1,495 lines, 27 `t(`, 6 alert/confirm): loads `/diet-plans`, `/foods`, `/diet-templates`, `/members?per_page=100` (~194-197); duplicate (~288), save (~377-380), create food (~399).
- `pages/ExerciseLibrary.tsx` (828 lines): GET `/exercise-library` (~118), settings (~129, ~207), custom video upload (~173), restore default (~195). Video resolver (`ExerciseVideoResolverService`) is tested: do not touch.
- `pages/Trainers.tsx` (769 lines, owner view of trainers, sessions, performance).
- Routes in `App.tsx`: trainer role ~202-205 (`/trainer-portal`, `/workouts`, `/diets`, `/exercise-library`, plus members/attendance), staff ~235-256 (`/trainer-portal`, `/workouts`, `/diets`, `/exercise-library`, `/trainers`).
Backend [READ]:
- Routes: library ~265-270 (`GET /exercises`, `POST /exercises` (`workouts.manage`), `GET /workout-templates`, `GET /foods`, `POST /foods` (`diet.manage`), `GET /diet-templates`); plans ~273-289 (`workout-plans` and `diet-plans`: index, show, store, update, `{id}/duplicate`, PATCH `{id}/status`); PT ~430-447 (`/trainers`, `/pt-sessions`, assign-member, schedule, performance-report, `/pt-sessions/{id}/complete`); trainer portal ~449-458 (`dashboard`, `members`, `sessions`, `sessions/{id}/complete`, `assign-workout`, `log-progress`, `fitness-overview`, `member/{id}/fitness`, `assign-diet`) under `permission:workouts.manage|trainers.manage`.
- `TrainerPortalController::resolveTrainer` (~24-42): trainer → self; others → `trainer_id` param or the first trainer of the gym.
- **[READ] Security gap:** `assignWorkout` (~162), `logProgress` (~206) and `assignDiet` (~345) validate `member_id` with `required|exists:members,id` only — NOT limited to the gym and NOT checked against `assigned_trainer_id`. Same `exists:members,id` in `WorkoutPlanController` (~78) and `DietPlanController` (~76). A trainer can write a plan or progress for any member id. Fix in Step 2 (gym-scoped `Rule::exists` + assigned-trainer check for role trainer → 403).
- `assignWorkout` accepts `goal in:fat_loss,muscle_hypertrophy,strength_conditioning,general_fitness,rehab`, `difficulty in:beginner,intermediate,advanced`, `days_per_week 1-7`, `exercises` array (min 1).
Data [READ] (migration `2026_11_20_000003_create_workout_diet_and_progress_tables.php`):
- `exercises.target_muscle_group` string; `is_system` flag on exercises, workout_templates, foods, diet_templates.
- `workout_templates`: `goal` (beginner_fitness, weight_loss, muscle_hypertrophy, strength_training, general_fitness, home_workout, push_pull_legs, upper_lower), `days_per_week`.
- `foods`: `serving_size`, `serving_unit` (piece, katori_bowl, grams, ml, scoop, tbsp), `category`, `dietary_tags` json.
- `diet_templates`: `goal` (balanced, muscle_gain, fat_loss, weight_management, vegetarian, high_protein, general_fitness), `dietary_preference` (vegetarian, non_vegetarian, vegan, eggetarian).
- System content comes ONLY from `WorkoutAndNutritionSeeder` (called by `DatabaseSeeder`): 5 workout goals, 2 diet templates (1 veg, 1 non-veg), foods mostly in grams (21 grams, 5 piece, 1 ml). **Production databases that were never seeded have no templates.** So new system content must be added by an idempotent command, not only a seeder.

## Files you may change
Frontend: `src/pages/TrainerPortal.tsx` → wrapper of new `src/pages/trainer/` (`TrainerHome.tsx`, `MyMembers.tsx`, `MemberFitness.tsx`, `AssignPlanSheet.tsx`, `PtToday.tsx`, `QuickLogSheet.tsx`, `useTrainer.ts`); `src/pages/WorkoutPlans.tsx` → wrapper of `src/pages/workouts/` (moved parts, ≤ 350 lines each); `src/pages/DietPlans.tsx` → wrapper of `src/pages/diets/` (moved parts, `SwapFoodSheet.tsx`); `src/pages/ExerciseLibrary.tsx` → wrapper of `src/pages/library/` (search, muscle filter, favourites); `src/pages/Trainers.tsx` (kit + PT commission view only; split if needed); `src/App.tsx` (routes); locale keys via the script.
Backend: `TrainerPortalController.php`, `WorkoutPlanController.php`, `DietPlanController.php` (member check + new `bulk-assign` only), `ExerciseController.php` (template filters only), new migration (`foods.name_hi`, `foods.name_mr`, `foods.household_unit` nullable string, `workout_templates.slug` + `diet_templates.slug` nullable unique per gym/system, `exercise_favourites` table: user_id, exercise_id, unique pair), new `app/Console/Commands/SyncFitnessLibraryCommand.php` (`gym:sync-fitness-library`, idempotent upsert by slug), new `database/data/fitness_library.php` (the template data array), `routes/api.php`, new `tests/Feature/TrainerFastPlanTest.php`.

## Step 1. Mechanical split (no behaviour change)
Move the five pages into their folders by the maps above; old files become 2-line re-exports so routes and lazy imports stay. Native dialogs → `toast`/`confirmSheet`. No file over 350 lines. Build passes. Commit "refactor(trainer): split pages, no behaviour change".

## Step 2. Safety fix + "My members"
- Backend: in `assignWorkout`, `logProgress`, `assignDiet`, `WorkoutPlanController::store/update`, `DietPlanController::store/update`: `member_id` must exist in the current gym (`Rule::exists('members','id')->where('gym_id', CurrentGym::require())`), and when the user is a trainer the member must have `assigned_trainer_id = user.id` (else 403 "This member is not assigned to you"). Owners/managers unchanged.
- `GET /api/trainer-portal/members` gains (additive) per member: `has_workout`, `has_diet`, `plan_ends_on`, `last_visit`, `days_absent`, `last_weight`, `weight_change_30d`, so the list needs no extra calls (≤ 6 queries for 50 members).
- `MyMembers.tsx`: chips **All · No plan · Plan ending · Absent · Not progressing** (no weight change in 30 days, or no log); row = photo/initial, name, small status line ("No plan", "Absent 9 days", "−2.1 kg this month"); tap → `MemberFitness`.
- `MemberFitness.tsx` (one page): today's workout (or "No plan" + red **Give a plan**), last weights per exercise (from existing `member/{id}/fitness`), diet summary, progress chart (simple SVG like Phase 11), **Log weight/waist** (`QuickLogSheet` → existing `log-progress`).

## Step 3. Assign in 3 taps
- `AssignPlanSheet` (from MemberFitness or from My members with multi-select):
  1. **Goal** as big cards: Lose fat · Gain weight · Strength · Beginner · Women · Senior 50+ · Home workout.
  2. **Level + days**: Beginner/Intermediate/Advanced chips, 3/4/5/6 days chips. Diet: Veg · Egg · Non-veg · Jain, and **Budget** switch.
  3. **Preview**: list of days with exercise names and sets×reps, the diet day with meals; **Assign** (red). "Edit before assigning" is a secondary link that opens the existing editor prefilled.
- Backend: `POST /api/workout-plans/bulk-assign` and `POST /api/diet-plans/bulk-assign` `{ template_id, member_ids[≤50], start_date? }` (permission `workouts.manage` / `diet.manage`); copies the template into a member plan for each member in one transaction, skips members who already have an active plan unless `replace=true`, returns `{ created, skipped }`. Trainer: every member must be assigned to them (else 403 for the whole request). Template filters on `GET /workout-templates?goal=&level=&days=` and `GET /diet-templates?preference=&goal=&budget=`.
- Map UI goals to stored values in one place (`trainer/goals.ts`): Lose fat → `weight_loss`/`fat_loss`, Gain weight → `muscle_hypertrophy`/`muscle_gain`, Strength → `strength_training`, Beginner → `beginner_fitness`, Home → `home_workout`, Women/Senior → new template slugs (Step 4). Do not change existing enum-like validation lists except to ADD values.

## Step 4. Ready templates (Indian, simple)
- `database/data/fitness_library.php` + `gym:sync-fitness-library` (run in `DatabaseSeeder` too; safe to run many times; only touches `is_system=true` rows by `slug`; never edits gym-made templates):
  - Workout templates (system): for each goal Lose fat, Gain weight, Strength, Beginner, Women, Senior 50+, Home: 3-day and 4-day versions (5-6 day only where it makes sense), using exercises that already exist in the system library (look them up by name; skip missing with a warning, do not create videos).
  - Diet templates (system): Veg, Egg, Non-veg, Jain × (Lose fat, Gain weight, Balanced), each with a **Budget** version (dal, rice, roti, poha, chana, seasonal sabzi, curd, banana, eggs where allowed). Meals: Breakfast, Lunch, Snack, Dinner. Quantities in household units (`household_unit`: 1 katori, 2 roti, 1 glass, 1 plate, 1 bowl, 2 eggs) with grams kept for macros.
  - Add the Indian foods these need (roti, bhakri, poha, upma, idli, dal, rajma, chole, paneer, curd, buttermilk, sprouts, peanuts, seasonal sabzi, rice, khichdi, eggs, chicken curry, fish curry, banana, chana) with `name_hi`, `name_mr`, `dietary_tags` (veg/egg/non_veg/jain) and approximate macros per household unit. Label macros as approximate.
- UI shows Indian food names in the user's language when `name_hi`/`name_mr` exist.

## Step 5. Diet: swap in 1 tap
- On any diet item, **Swap** opens `SwapFoodSheet` with 3-6 similar foods (same `category` and same diet tags, calories within ±25 % for the same household unit); tap one → replaced in that member's plan (existing `PUT /diet-plans/{id}`). Macros shown small under each meal, not as the main thing.

## Step 6. Library
- Search box + muscle chips (Chest, Back, Legs, Shoulders, Arms, Core, Full body, mapped from `target_muscle_group`) + **Favourites** (star; `exercise_favourites`, `GET/POST/DELETE /api/exercise-favourites`). Rows show name + muscle + equipment; the video opens only on tap in a sheet. Custom video upload/restore stay for owner/manager.

## Step 7. PT sessions
- `PtToday.tsx` (trainer home): "Today: 4 sessions" list (time, member, sessions left in package), big **Done** per row (existing complete endpoint; optional note), "Missed" secondary. "This month: 22 sessions · Commission ₹4,400" for the trainer (from existing dashboard/performance data; if commission is not available per trainer, show sessions only and add Needs follow-up). Owner/manager: same list for all trainers with a trainer filter in `Trainers.tsx`.
- Trainer home order: PT today → My members needing attention (No plan / Absent) → quick links (Workouts, Diets, Library).

## Tests (`tests/Feature/TrainerFastPlanTest.php`)
- Trainer cannot assign a workout/diet or log progress for a member not assigned to them (403) or from another gym (422); owner can for any member of their gym.
- Bulk assign 3 members from a system template creates 3 plans, skips a member who already has an active plan unless `replace=true`, rejects 51 ids, rejects if one member is not the trainer's.
- `gym:sync-fitness-library` twice → same row counts; a gym-made template with the same name is untouched.
- Template filters return only matching goal/level/days/preference.
- Favourites are per user and gym-safe.
- `WorkoutDietAndProgressTest` and `ExerciseVideo` tests pass unchanged.

## Done when
A new member gets a workout + diet in under 1 minute (3 taps after opening the member). Trainers can only touch their own members. Files in the new folders ≤ 350 lines. All strings translated. Existing tests pass.

## Before you finish
1. `cd backend && php artisan test` and `cd frontend && npm run build`. Paste the real result lines. If something fails, fix it or report it; never delete or weaken a test to pass.
2. `npm run theme:lint -- --strict` and `node src/theme/contrast.mjs`.
3. Check only this phase's screens (Trainer home, My members, Member fitness, Assign sheet 3 steps, Swap food, Library, PT today, Trainers owner view) at 375px and 1280px, light and dark, in Marathi, logged in as a trainer AND as an owner, on a scratch copy of the database (never the developer's real DB; run `gym:sync-fitness-library` there).
4. Append to `docs/antigravity/PROGRESS.md`, at most 12 lines: phase, commits, what changed, new endpoints/components/commands and how to use them (say that production must run `php artisan gym:sync-fitness-library` once), test result, Needs follow-up, what you did NOT verify.
5. Stop. Do not start the next phase.
