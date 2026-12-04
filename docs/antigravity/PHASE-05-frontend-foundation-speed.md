# PHASE 05: Fast, installable app shell for cheap phones and weak internet

You are working on **Gym Business OS**, a multi-gym management app for Indian gyms. Laravel 12 API in `backend/`, React 19 + TypeScript + Vite 6 + Tailwind 4 PWA in `frontend/`. Languages: English, Hindi, Marathi. Users include people with little schooling, on cheap Android phones. Windows machine; PHP 8.2, Node 24.

## Rules for this phase
1. Your memory is small (100k tokens). Read only the files named here. Before opening a file check its line count; over 400 lines, grep first and read ranges. Never open package-lock.json, node_modules, dist or seeders in full. NEVER open `src/locales/hi.json` or `mr.json` (≈66 KB each, Devanagari, far more tokens than their size suggests); `en.json` only by grep.
2. Work ONLY on this phase and ONLY in "Files you may change". If another file must change, write it under "Needs follow-up" in your report instead. Exception: a one-line import needed to make your new file work.
3. Do not remove any existing feature, route or API field. Pages keep working exactly as today apart from the fixes listed.
4. "Already checked" facts were verified on 1-4 Dec 2026 up to commit 4202f72 (end of Phase 04B): do not repeat that investigation. [PROVEN] = reproduced by running code. [SEEN] = seen in the running app. [READ] = read in the code, not run. Line numbers marked ~ may have moved: grep for the named code. If a fact no longer holds, skip that step and say so.
5. This phase is frontend only. Do not change backend files.
6. Every new visible text goes through t() with en, hi and mr, added with the script from step 3 (not by hand-editing locale files).
7. Dependencies: allowed are `workbox-routing`, `workbox-strategies`, `workbox-expiration` (same Workbox family `vite-plugin-pwa` already pulls in; check the installed version and match it). Icons may be generated once with `npx @vite-pwa/assets-generator` WITHOUT adding it to package.json. Nothing else.
8. No console errors. Keep it light.
9. Never ask for, print or store real keys or passwords.

## Start
- `git status` must be clean. On `main`, `backend/app/Services/CashSummaryService.php` must exist (Phase 04B merged). If not, stop and say "Phase 04B is not merged".
- `git switch main` and `git switch -c improve/phase-05`.
- Read `docs/antigravity/PROGRESS.md` (short). Do not read the other phase files or the review.
- Run `npm run build` once first and write down the sizes (the "before" numbers).
- Plan in at most 10 lines, then build in small commits (one per step).

## Goal
The app opens fast on a ₹8,000 Android phone with slow 4G, can be installed from Chrome, opens offline, never loses a queued action to the wrong gym, and gives one consistent way to show success, errors and confirmations. Same features as today.

## Already checked (do not redo)
Size and loading:
- [PROVEN] `npm run build` on 4 Dec: ONE JS file 1,730 KB (366 KB gzip) and CSS 156 KB (20 KB gzip). Every page and all three languages load before the login screen shows.
- [READ] `src/App.tsx` (182 lines) imports all ~35 pages eagerly; no `lazy`/`Suspense`. `src/main.tsx` imports `./i18n` which imports `en.json`, `hi.json`, `mr.json` (39 + 66 + 67 KB raw) statically.
Translations:
- [PROVEN] `hi` and `mr` contain all 888 keys of `en`. But 114 of the 444 keys used in code with `t('key', 'Default')` exist in NO locale file, so Hindi/Marathi users see the English default. Most come from Phases 00-04B (billing.*, cash_closing.*, member_portal.*, settings GST/Razorpay cards) plus older ones (attendance.*, dashboard.col_*, pos.col_*, inventory.*, common.theme, common.menu, common.retry, common.udhar, leads.follow_up, payments.*). Get the exact list with the script you build in step 3; do not grep for it by hand.
- [READ] `src/i18n.ts` (55 lines) uses i18next + LanguageDetector; lang saved in localStorage `gym_user_language`; `<html lang>` is kept in sync.
PWA and offline:
- [READ] `vite.config.ts`: `VitePWA({ strategies: 'injectManifest', srcDir: 'src', filename: 'sw.ts', registerType: 'autoUpdate', includeAssets: ['favicon.ico'], manifest: { name, short_name, theme_color '#090d16', … } })`: no icons, no start_url, scope or lang. `favicon.ico` does not exist; `public/` has only `favicon.svg` and `icons.svg`.
- [READ] `src/sw.ts` only calls `precacheAndRoute` plus `skipWaiting`/`clients.claim`: no navigation fallback, so refreshing `/members` while offline shows the browser error page; silent update can swap code under a cashier mid-payment.
- [READ] The backend also serves a per-gym manifest (`/api/gyms/{slug}/manifest.webmanifest`, BrandingController). Do not break or replace it; only the default app manifest is in scope.
- [READ] `index.html` (41 lines): `maximum-scale=1.0, user-scalable=no` (blocks zoom for older users); Google Fonts link (fonts move to self-hosting in Phase 06, leave them).
- [READ] `src/lib/outbox.ts`: queue in localStorage key `gym_outbox_queue`, NOT tied to gym or user, so items queued by one login are replayed later under whoever is logged in. Used by `Attendance.tsx` (check-in), `Payments.tsx` ~155 and `PendingPayments.tsx` ~203 (money). `AuthContext` shows the count. Since Phase 04A, POST /payments without an open due returns 422, so a queued plain payment can fail on replay and must show that clearly.
- [READ] `src/api/client.ts` `errorMessage()` ~139 returns "Network connection unavailable. Changes will be saved offline." for EVERY network error, even on screens that do not queue anything.
Feedback and crashes:
- [READ] 54 uses of `alert(` / `confirm(` / `prompt(` across 17 pages. This phase only builds the replacement (step 7) and uses it in the files it already touches; other pages switch over in their own later phases.
- [SEEN in Phase 01 report] `Leads.tsx` crashes with "o.filter is not a function" and `TrainerPortal.tsx` with "f.filter is not a function" although the API answers 200. [READ] Cause: the APIs return a Laravel paginator object inside a key. `Leads.tsx` ~137 does `setLeads(resLeads.data.data || resLeads.data || [])`; `LeadController::index` returns `{ leads: <paginator>, pipeline: {…} }`, so the list is at `leads.data` (and the page reads `counts`, which does not exist; use `pipeline`). `TrainerPortal.tsx` ~140 does `setSessions(sessRes.data.sessions || …)`, but `TrainerPortalController::sessions` returns `{ sessions: <paginator> }`, so the list is at `sessions.data`.
- [READ] No error boundary exists: one page crash blanks the whole app.

## Files you may change
`frontend/src/App.tsx`, `src/main.tsx`, `src/i18n.ts`, `src/sw.ts`, `src/lib/outbox.ts`, `src/api/client.ts`, `src/context/AuthContext.tsx` (outbox wiring only), `vite.config.ts`, `index.html`, `package.json` (scripts + the allowed workbox packages), `public/*` (icons), `frontend/scripts/i18n.mjs` (new), `src/locales/*.json` ONLY through that script, new files under `src/components/feedback/`, `src/components/ErrorBoundary.tsx`, `src/components/PageSkeleton.tsx`, `src/components/UpdateBanner.tsx`, `src/components/LanguageSwitcher.tsx` and `src/pages/SelfCheckIn.tsx` (language calls only); and for the listed fixes only: `src/pages/Leads.tsx` (the load function), `src/pages/TrainerPortal.tsx` (the load function), and the offline/queued messages in `Attendance.tsx`, `Payments.tsx`, `PendingPayments.tsx`.

## Step 1. Code splitting
- `React.lazy` every page in `App.tsx`; one `<Suspense fallback={<PageSkeleton/>}>` around the routes inside `Layout`, and one around the public check-in routes. Login stays eager (first screen).
- Keep routing logic, role redirects and guards exactly as they are (Phase 01 added the index redirects; do not change them).
- Prefetch on idle (`requestIdleCallback`, fallback `setTimeout`) the 3 most likely next pages for the logged-in role: owner/manager Dashboard, Members, Payments; front desk Attendance, Members, Payments; trainer TrainerPortal, Members, WorkoutPlans; member MemberPortal.
- `vite.config.ts` `build.rollupOptions.output.manualChunks`: `react` (react, react-dom, react-router-dom), `i18n` (i18next*), `icons` (lucide-react) so they cache across releases. Do not over-split pages.

## Step 2. Load one language
- `i18n.ts`: bundle only `en` statically (fallback). Load `hi`/`mr` with `import()` and `i18n.addResourceBundle` before `changeLanguage`; export `setAppLanguage(lang): Promise<void>` and use it wherever the language changes today (`AuthContext` login/refreshMe/setLanguage and `LanguageSwitcher` call `i18n.changeLanguage`: also `SelfCheckIn.tsx` ~164 and ~216; grep and update the calls, keep their behaviour). Workbox: `vite-plugin-pwa` 0.21.2 uses `workbox-build` ^7.3, so add `workbox-routing`, `workbox-strategies`, `workbox-expiration` at ^7.3.
- First paint: if the saved language is hi/mr, wait for that bundle (max 2 s, then show en) so the screen does not flash English.
- If no saved language and the device language starts with `hi` or `mr`, use it.

## Step 3. Translation script (`frontend/scripts/i18n.mjs`, plain Node, no dependencies)
Commands:
- `node scripts/i18n.mjs check`: lists keys used in `src` via `t('a.b'` (also `t("…")`) that are missing in any locale, and keys missing in hi/mr compared with en. Exit 1 if any are missing.
- `node scripts/i18n.mjs add <key> "<en>" "<hi>" "<mr>"`: adds one key to all three, keeps nested structure, 2-space indent, UTF-8, keeps key order stable.
- `node scripts/i18n.mjs add-batch <file.json>` where the file is `{ "key": { "en": "", "hi": "", "mr": "" }, … }`; refuses to overwrite an existing key unless `--force`.
- `node scripts/i18n.mjs missing-defaults`: prints the missing keys together with the English default text found in the code (the second argument of `t()`), so you can translate without opening pages.
- Add `"i18n:check": "node scripts/i18n.mjs check"` to package.json and run it inside `npm run build` (`"build": "node scripts/i18n.mjs check && tsc -b && vite build"`).
Then: run `missing-defaults`, write ONE batch file with all 114 (or however many it finds) keys in simple, spoken Hindi and Marathi (short words a gym owner uses: फी/शुल्क, बाकी/थकबाकी, हजेरी; numbers stay Latin digits), apply it with `add-batch`, delete the batch file. Keep English defaults as the `en` value unless they are clearly broken. List in the report any translation you were unsure of.

## Step 4. Installable PWA
- Generate from `public/favicon.svg`: `pwa-64x64.png`, `pwa-192x192.png`, `pwa-512x512.png`, `maskable-icon-512x512.png`, `apple-touch-icon-180x180.png`, `favicon.ico` (one-off `npx @vite-pwa/assets-generator --preset minimal-2023 public/favicon.svg`, or any method that adds no dependency). Commit the PNGs.
- Manifest: `id: '/'`, `start_url: '/'`, `scope: '/'`, `display: 'standalone'`, `lang: 'en'`, `orientation: 'portrait'`, `theme_color` and `background_color` (keep current values), `icons` with purpose `any` and `maskable`. Fix `includeAssets`.
- `index.html`: `<link rel="apple-touch-icon" …>`, `<meta name="theme-color" …>`, and viewport `width=device-width, initial-scale=1, viewport-fit=cover` (remove `maximum-scale` and `user-scalable=no`). Inputs stay at least 16px so iOS does not auto-zoom; if any input in the touched files is smaller, note it for Phase 06 instead of changing pages.

## Step 5. Service worker
- `registerType: 'prompt'`. In `sw.ts`: keep `precacheAndRoute`; add `NavigationRoute` to the precached `index.html` (denylist `/api/`); remove the unconditional `skipWaiting()` and instead listen for a `SKIP_WAITING` message.
- Runtime caching with `NetworkFirst` (network timeout 4 s, max 60 entries, max age 1 day, cache name `api-get`) ONLY for these GET endpoints: `/api/me`, `/api/members`, `/api/membership-plans`, `/api/branches`, `/api/settings`, `/api/attendance/today-stats`, `/api/member-portal/profile`, `/api/member-portal/fitness-today`. Never cache POST/PUT/DELETE, `/api/payments*`, `/api/pending-payments*`, `/api/cash-closings*`, `/api/billing*`, `/api/settings/online-payments`, or anything under `/api/self-check-in`. Responses are per user: include the Authorization header in the cache key (custom `cacheKeyWillBeUsed` plugin) or skip caching when it is absent, and clear the `api-get` cache on logout (post a `CLEAR_USER_CACHE` message from AuthContext logout).
- `UpdateBanner.tsx` (via `virtual:pwa-register/react` `useRegisterSW`): thin bar "New version ready" + button "Update now" (sends SKIP_WAITING and reloads). Never reload automatically. Mount it once in the app shell.

## Step 6. Safe outbox
- Storage key per session owner: `gym_outbox:{gymId}:{userId}`. Each item stores `gymId`, `userId`, `branchId`, `createdAt`, `attempts`, `lastError`. On startup, move items from the old `gym_outbox_queue` into the current user's key only if they were created in the last 24 h and the user is logged in; otherwise drop them and log a console warning (no data from another login is ever replayed).
- `syncOutbox` sends an item only if the logged-in user and gym match the item; sends it with the item's `branchId` as `X-Branch-ID`; keeps the item's `client_uuid` so the server de-duplicates; max 5 attempts with back-off; a 4xx response (other than 408/429) marks the item failed with the server message and stops retrying it.
- Allowed queue types: attendance check-in, fee collection (`/payments`, `/pending-payments/{id}/collect`), new member. Anything else must not be queued.
- `errorMessage()` no longer promises offline saving. Network error text: "No internet. Please try again." `submitWithOutbox` returns `{queued: true}` and the CALLER shows "Saved on this phone. It will be sent when internet returns." Update the three callers' messages accordingly.
- Small "Waiting to send (N)" panel opened from the existing outbox counter in the app shell: list items with label, time, status, and buttons Retry and Remove (Remove asks for confirmation using step 7's `confirmSheet`).

## Step 7. Feedback kit (`src/components/feedback/`)
- `toast.success(text)`, `toast.error(text)`, `toast.info(text)`, `toast.undo(text, onUndo, ms = 6000)`: bottom of the screen above the bottom bar, max 2 at once, readable at 16px, `role="status"` / `role="alert"`, auto-hide 4 s (errors stay until tapped).
- `confirmSheet({ title, message, confirmText, cancelText, danger }): Promise<boolean>`: bottom sheet on phones, centred dialog on desktop, 52px buttons, focus trap, Escape and the phone's back button close it.
- One `<FeedbackHost/>` mounted in `main.tsx`. Small, no dependency, works in light and dark using existing CSS variables.
- Use it in the files this phase touches; do not replace alerts in other pages.

## Step 8. Error boundary and the two crashes
- `ErrorBoundary` around each route element: friendly message "Something went wrong on this screen", buttons "Try again" and "Go to home"; logs the error to the console. A crash in one page never blanks the menu.
- Fix `Leads.tsx` and `TrainerPortal.tsx` to read the list from the paginator (`x.data`) when the API returns a paginator, and default to `[]` when the shape is unexpected. Do not change the API.

## Done when
- `npm run build` passes, including `i18n:check` with 0 missing keys. Report before/after sizes: first load for `/login` must be ≤ 130 KB gzip JS, and owner dashboard total ≤ 190 KB gzip JS. If a budget is missed, report which chunk is heavy and why; do not hack around it.
- `npm run preview`, Chrome DevTools: Lighthouse "Installable" passes; Application > Manifest shows icons without errors.
- Offline test (DevTools offline): reload `/members` → app shell + cached list or a clear offline message, never the browser error page. Check in a member offline → "Saved on this phone"; back online → sent once (server shows one attendance row). Log out and log in as another user: the old queue is not sent.
- Leads and Trainer Workspace open without errors.
- Marathi user: no English flash on first load; the 114 formerly-missing texts show in Marathi.
- If you cannot run a browser (DevTools blocked before), say so plainly and list what you checked by build output and code only.

## Out of scope: write under "Needs follow-up"
Fonts, colours and the UI kit (06), navigation and Today screen (07), replacing alerts page by page (08-15), the camera scanner (10), server-side changes.

## Before you finish
1. Paste the real build output lines (sizes) and the i18n check result. If something fails, fix it or report it; never delete or weaken a check to make it pass.
2. Check Login, Members, Leads, Trainer Workspace and the update banner at 375px and 1280px, light and dark, in Marathi.
3. Append to `docs/antigravity/PROGRESS.md`, at most 12 lines: phase 05, commit, before/after sizes, how to use `toast`, `confirmSheet`, `setAppLanguage` and the i18n script, test result, Needs follow-up, what you did NOT verify.
4. Stop. Do not start the next phase.
