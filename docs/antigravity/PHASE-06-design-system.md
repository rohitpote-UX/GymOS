# PHASE 06: Design system: the look and the building blocks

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

## Start
- `git status` must be clean (Phase 00 is the only exception). `git switch -c improve/phase-06` from the previous phase's merged work.
- Read `docs/antigravity/PROGRESS.md` (short). Do not read the other phase files or the review.
- Plan in at most 10 lines, then build in small commits.

## Goal
One distinctive, calm, sporty design language and a small kit. No page is redesigned here.

## Already checked (do not redo)
- [SEEN] Mixed identity: red on Dashboard, emerald buttons and navy (#0f172a) cards on Members/Attendance/Settings, rose on Udhar, red→orange gradient in the portal. [PROVEN] 1,440 hardcoded hex classes, 832 uses of 8-11px text, 1,298 `text-xs`.
- [SEEN] Barlow Condensed has no Devanagari, so Marathi headings fall back to a smeared bold; Latin and Devanagari digits are mixed in one card ("9 /९").
- [SEEN] On the member portal at 375px, 61 text elements are under 12px and 23 of 50 tap targets are under 40px.

## Design direction: "Akhada" (अखाडा)
Warm, confident, quiet. Think of chalk, red earth and iron: not neon, not glass, no gradients.
- Colour: chalk `#F7F4EE` page, white cards, ink `#1A1613`, earth red `#C8281E` (one primary action per screen), money green `#0B7A4B`, due amber `#B45309`, danger `#B42318`, hairline `#E5DFD3`. Dark: `#14110F`, card `#1E1A17`, text `#F3EEE6`, red `#F0483C`. Status always = colour + icon + word. Check WCAG AA.
- Type: one family for all three scripts, Anek Devanagari variable (includes Latin), self-hosted woff2 subset (`@fontsource-variable/anek-devanagari`; if its axes differ from expectation use what it ships). Big numbers wide and heavy; body 16px; minimum 13px anywhere. No uppercase or letter-spacing in hi/mr.
- Numbers: always Latin digits with Indian grouping in every language (`numberingSystem:'latn'`), no paise unless non-zero.
- Shape: radius 16 cards, 14 controls, 1px hairline, almost no shadow. Spacing 4/8/12/16/24/32. Controls 52px main, 44px minimum.
- Signature: the "Hisaab strip", one full-width band with today's money as huge numerals, and a thick chalk-line progress mark under it. Used on Today, Udhar, Cash closing and the member pass, nowhere else.
- Motion: 160-220 ms, transform/opacity only; one hero moment: after money or check-in a chalk tick draws itself and the number rolls. `prefers-reduced-motion` respected. Short vibration on success where supported.

## Files you may change
`src/index.css`, `src/theme/*` (new), `src/components/ui/*` (new), `src/lib/formatters.ts`, `package.json` (font only), `index.html` (remove Google Fonts), `src/pages/dev/Kit.tsx` + a route guarded by `import.meta.env.DEV` in App.tsx. The existing `.btn-gym-*`, `.card-gym*`, `.bg-gym-*` classes must keep working: map them onto the new tokens so old pages improve at once.

## Steps
1. Tokens as CSS variables + Tailwind 4 `@theme`. Map legacy classes.
2. UI kit, each under 120 lines, typed, keyboard accessible: Button, IconButton, Field (label above, error below, numeric keypad for phone/amount), MoneyField (+500 chips), ChoiceChips, Card, ListRow (avatar, 2 lines, 1 value, 1 action), StatusPill, HisaabStrip, Sheet (bottom on phone, centred on desktop; focus trap, back button closes), Tabs, SearchBox, EmptyState (icon + 1 sentence + 1 button), Skeleton, StepHeader, StatTile, SuccessTick, PageHeader (icon + 1-3 words), DataTable (cards under 768px).
3. Formatters: latn digits, `money()`, `shortDate()`, `relativeDay()` ("आज", "उद्या", "3 दिवस बाकी").
4. Kit page showing everything in 3 languages × 2 themes.

## Done when
Kit page correct at 320, 375, 768, 1280 in en/hi/mr, light/dark, no clipped matras, axe has no serious issues, build passes, fonts ≤ 90 KB total loaded.

## Before you finish
1. `cd backend && php artisan test` (if you touched backend) and `cd frontend && npm run build` (if you touched frontend). Paste the real result lines. If something fails, fix it or report it; never delete or weaken a test to pass.
2. Check only this phase's screens at 375px and 1280px, light and dark, in Marathi.
3. Append to `docs/antigravity/PROGRESS.md`, at most 12 lines: phase, commit, what changed, new files/services/components and how to use them, test result, Needs follow-up, what you did NOT verify.
4. Stop. Do not start the next phase.
