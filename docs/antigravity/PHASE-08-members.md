# PHASE 08: Members: split the giant file, simplify the list and profile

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
- `git status` must be clean (Phase 00 is the only exception). `git switch -c improve/phase-08` from the previous phase's merged work.
- Read `docs/antigravity/PROGRESS.md` (short). Do not read the other phase files or the review.
- Plan in at most 10 lines, then build in small commits.

## Already checked (do not redo)
- `src/pages/Members.tsx` is 2,328 lines / 122 KB (~35k tokens). Do NOT read it whole. Grep `const \[`, `const handle`, `{/*` and read ranges.
- [SEEN] Add-member form is already good: phone first, contact picker, first/last name, plan, "More options". Keep the idea. Fix: "पहिले नाव * *" double star; mixed-language labels ("(Optional)", "No Plan").
- [SEEN] The list card is tall (one member ≈ 300px), shows raw "active", has emerald buttons, and "View Details" wraps.
- [READ] 9 alert/confirm calls. Photos are stored as base64 in the members table (`photo_data`) and returned in list responses: heavy. `/api/members` is 7 queries, fine.
- Phase 4 returns 422 with the existing member for a duplicate phone.

## Files you may change
`src/pages/Members.tsx` → `src/pages/members/*`, `backend/.../MemberController.php` (index/photo only), one migration if photos move to storage, `tests/Feature/MemberListTest.php`.

## Steps
1. Mechanical split first, no behaviour change, commit: MembersPage, MemberList, MemberRow, AddMemberSheet, MemberProfile (tabs), dialogs (renew, freeze, extend, cancel), hooks/useMembers. Build.
2. List: search (debounced 300 ms, cancels old requests), chips with counts: All, Due, Ending soon, Expired, Absent. Row 72px: photo/initials, name, plan + "12 days left", right side due amount or tick. Tap = profile. Quick icons: call, WhatsApp. Infinite scroll 20.
3. Status in words + colour from the server: Active, Ending in N days, Expired N days ago, Frozen, New.
4. Profile: header (photo, name, status, call/WhatsApp), two big buttons "Take fee" and "Renew" (they open the existing dialogs until Phase 9 replaces them), then tabs Overview, Payments, Attendance, Fitness. Freeze/Extend/Cancel under ⋯ using confirmSheet, hidden without permission.
5. Photos: upload resized to 400px JPEG/WebP (client) to storage disk; API returns URL; list never returns base64; command migrates old ones (dry run by default).
6. All text through t(); toasts instead of alerts.

## Done when
No file over 350 lines; /api/members 20 rows < 25 KB; add member works by phone + name + plan in under 20 s; duplicates offer "Open existing"; suite + build pass.

## Before you finish
1. `cd backend && php artisan test` (if you touched backend) and `cd frontend && npm run build` (if you touched frontend). Paste the real result lines. If something fails, fix it or report it; never delete or weaken a test to pass.
2. Check only this phase's screens at 375px and 1280px, light and dark, in Marathi.
3. Append to `docs/antigravity/PROGRESS.md`, at most 12 lines: phase, commit, what changed, new files/services/components and how to use them, test result, Needs follow-up, what you did NOT verify.
4. Stop. Do not start the next phase.
