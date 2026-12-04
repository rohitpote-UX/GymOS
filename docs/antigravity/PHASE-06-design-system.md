# PHASE 06: Design system "Akhada": one calm look and a small UI kit

You are working on **Gym Business OS**, a multi-gym management app for Indian gyms. Laravel 12 API in `backend/`, React 19 + TypeScript + Vite 6 + Tailwind 4 PWA in `frontend/`. Languages: English, Hindi, Marathi. Users include people with little schooling, on cheap Android phones. Windows machine; PHP 8.2, Node 24.

## Rules for this phase
1. Your memory is small (100k tokens). Read only the files named here. Before opening a file check its line count; over 400 lines, grep first and read ranges. Never open package-lock.json, node_modules, dist, `src/locales/*.json` (use `node scripts/i18n.mjs`), or any page file in full.
2. Work ONLY on this phase and ONLY in "Files you may change". If another file must change, write it under "Needs follow-up" in your report instead. Exception: a one-line import needed to make your new file work.
3. Do NOT redesign or edit pages in this phase. Pages improve only through the global changes in steps 1-3. Pages are rebuilt with the kit in Phases 07-15.
4. "Already checked" facts were verified on 1-4 Dec 2026 up to commit df9d46e (end of Phase 05): do not repeat that investigation. [PROVEN] = reproduced by running code. [SEEN] = seen in the running app. [READ] = read in the code, not run. Line numbers marked ~ may have moved: grep for the named code. If a fact no longer holds, skip that step and say so.
5. Frontend only. No backend changes.
6. Every new visible text goes through t() with en, hi and mr, added with `node scripts/i18n.mjs add …` (Phase 05).
7. Dependencies: only `@fontsource-variable/anek-devanagari` (5.3.0 exists on npm; it includes Latin glyphs). No UI library, no animation library, no chart library, no CSS-in-JS.
8. No console errors. Keep it light: the whole kit + tokens must add at most 15 KB gzip JS and 8 KB gzip CSS.
9. Never ask for, print or store real keys or passwords.

## Start
- `git status` must be clean. On `main`, `frontend/scripts/i18n.mjs` must exist (Phase 05 merged). If not, stop and say "Phase 05 is not merged".
- `git switch main` and `git switch -c improve/phase-06`.
- Read `docs/antigravity/PROGRESS.md` (short). Do not read the other phase files or the review.
- Run `npm run build` once and note CSS/JS sizes ("before").
- Plan in at most 10 lines, then build in small commits (one per step).

## Goal
One distinctive, calm, sporty visual language that works for a 55-year-old gym owner reading Marathi on a cheap phone in sunlight, plus a small kit of building blocks that later phases use to rebuild every page. Existing pages should already look calmer and more consistent after this phase without being edited.

## Already checked (do not redo)
- [SEEN] Mixed identity today: red brand on Dashboard, emerald buttons and navy (#0f172a) cards on Members/Attendance/Settings, rose on Udhar, a red→orange gradient in the member portal.
- [PROVEN] Class usage in `src/**/*.tsx` (4 Dec): Tailwind palette classes `slate` 6,864, `emerald` 1,448, `rose` 560, `amber` 386, `blue` 110, `neutral` 94, `sky` 76, `red` 73, `purple` 62, `indigo` 34, `teal` 18; arbitrary hex classes like `[#D92332]` 1,456; tiny text `text-[8-11px]` 835; `text-xs` 1,327. Project token classes: `border-gym` 320, `text-gym-primary` 236, `text-gym-red` 100, `bg-gym-card` 83, `bg-gym-main` 79, `bg-gym-red` 66, `card-gym` 24, `btn-gym-*` 11.
  Consequence: remapping only the `*-gym-*` classes would change little. The big lever is redefining Tailwind 4's palette variables (`--color-slate-*`, `--color-emerald-*`, …) in `@theme`, which instantly re-themes all 6,864 slate uses and the rest.
- [READ] `src/index.css` (445 lines): `@import "tailwindcss"`, `@custom-variant dark (… .dark … [data-theme="dark"] …)`, `@theme` (lines ~5-70) with `--font-display` (Barlow Condensed, Teko), `--font-sans` (Inter), light/dark variables `--bg-main`, `--bg-card`, `--border-main`, `--text-primary/secondary/muted`, `--brand-red*`, `--semantic-*`; `@layer base` (~74, inputs at `font-size: .875rem`, which makes iOS zoom into fields), `@layer components` (~172: `.text-gym-hero/title/section/card-title/body/sub/micro`, `.btn-gym-*`, `.card-gym*`, `.badge-gym-*`), `@layer utilities` (~367: `.bg-gym-*`, `.text-gym-*`, `.border-gym*`). Devanagari rules at ~140-155 (`font-size: .75rem !important` for micro text). `src/App.css` (184 lines): check with grep whether anything still imports it.
- [READ] `index.html` loads Barlow Condensed, Inter, Noto Sans Devanagari and Teko from Google Fonts (network, render-blocking). [SEEN] Barlow Condensed has no Devanagari, so Marathi headings fall back to a heavy, smeared bold.
- [SEEN] Latin and Devanagari digits mixed in one card ("9 /९"). [READ] `src/lib/formatters.ts` (129 lines) uses `mr-IN`/`hi-IN` in `Intl.NumberFormat`/`DateTimeFormat`, which produce Devanagari digits; 68 call sites use these helpers and ~170 places call `toLocaleString('en-IN')` directly (already Latin).
- [SEEN] Member portal at 375px: 61 text elements under 12px, 23 of 50 tap targets under 40px.
- [READ] Theme switching: `src/context/ThemeContext.tsx` sets `.dark`/`.light` and `data-theme` on `<html>`; an inline script in `index.html` does the same before paint. Keep both mechanisms.
- [READ] Phase 05 built `src/components/feedback/` (`toast`, `confirmSheet`, `FeedbackHost`, `OutboxPanel`), `ErrorBoundary`, `PageSkeleton`, `UpdateBanner`. Restyle them with the new tokens; do not change their APIs.

## Design direction: "Akhada" (अखाडा)
Warm, confident, quiet: chalk, red earth and iron. Not neon, not glass, no gradients, almost no shadows. One strong idea done precisely, so a counter worker is never slowed down.

### Colour tokens (CSS variables; Tailwind `@theme` names in brackets)
Light:
- page `--ak-chalk #F7F4EE`, surface `--ak-surface #FFFFFF`, sunken `--ak-sunken #EFEAE1`, hairline `--ak-line #E5DFD3`
- ink `--ak-ink #1A1613`, ink-2 `--ak-ink-2 #4A433C`, muted `--ak-muted #756C62`
- earth red `--ak-red #C8281E` (ONE primary action per screen), hover `#A8201A`, tint `#F9E3DF`
- money green `--ak-green #0B7A4B`, tint `#E1F2EA`
- due amber `--ak-amber #B45309`, tint `#FCEBD7`
- danger `--ak-danger #B42318`, info `--ak-info #1D5C8F`
Dark:
- page `#14110F`, surface `#1E1A17`, sunken `#181512`, hairline `#332D28`
- ink `#F3EEE6`, ink-2 `#CFC6BA`, muted `#9C9184`
- red `#F0483C`, green `#3CC48A`, amber `#F2A33A`, danger `#F26B5E`, info `#6FB1E6`
Check every text/background pair with a contrast script (WCAG AA: 4.5:1 body, 3:1 large text and icons) and adjust the shade if a pair fails; report the final table. Status always = colour + icon + word, never colour alone.

### Palette remap (the big lever)
In `@theme`, redefine:
- `--color-slate-50 … 950` and `--color-neutral-*`, `--color-zinc-*`, `--color-gray-*` → a warm neutral scale built from chalk → ink (50 ≈ chalk, 900 ≈ ink, 950 ≈ dark page).
- `--color-emerald-*` and `--color-green-*` → money-green scale; `--color-rose-*` and `--color-red-*` → earth-red scale; `--color-amber-*` → due-amber scale; `--color-sky-*`/`--color-blue-*` → info scale; `--color-purple-*`, `--color-indigo-*`, `--color-teal-*` → info scale too (fewer hues).
- Keep each scale's relative lightness so existing light/dark class pairs keep their contrast. After the remap, spot-check 6 pages (step 7); if a page becomes unreadable, adjust the scale, never the page.
- Do NOT try to rewrite the 1,456 arbitrary `[#hex]` classes here. Map the two brand reds `#D92332`/`#F02D3A` and the near-black surfaces `#101010`, `#18181B`, `#1C1C1C`, `#141414`, `#0f172a` by adding them to the legacy variable layer only where a variable already exists. Write the remaining hex count in the report for Phases 07-16.

### Type
- One family for all three scripts: `Anek Devanagari Variable` (self-hosted through `@fontsource-variable/anek-devanagari`; import only the subsets `latin` and `devanagari` with `font-display: swap`). Fallback: `system-ui, "Noto Sans Devanagari", sans-serif`.
- Display (numbers, page titles): weight 700-800, and if the package ships the `wdth` axis use width 115-125 for big numerals (check the package's CSS; if there is no width axis, use weight only and say so).
- Body 16px / line-height 1.55 (Devanagari 1.7). Minimum text size anywhere: 13px. No uppercase and no letter-spacing for `:lang(hi)`/`:lang(mr)` (keep the existing rule, raise its size from 12px to 13px).
- Form fields 16px on phones (prevents iOS zoom; Phase 05 follow-up).
- Remove the Google Fonts links from `index.html`; total font bytes downloaded on first load ≤ 90 KB.

### Numbers
Always Latin digits with Indian grouping in every language: use locales `en-IN`, `hi-IN-u-nu-latn`, `mr-IN-u-nu-latn` for numbers, currency and dates. Currency: no paise when the value is whole (`₹1,500`), two decimals otherwise (`₹1,500.50`). Dates: short and spoken (`4 Dec`, `4 डिसें`, with the year only if it is not the current year).

### Shape, space, motion
- Radius: 16 cards, 14 controls, 999 pills. Hairline 1px. Shadow only for floating layers (sheet, toast).
- Spacing scale 4/8/12/16/24/32/48. Controls: 52px for the main action on a screen, 44px minimum for everything tappable.
- Motion 160-220 ms, transform and opacity only, `prefers-reduced-motion` respected.
- Signature element, used ONLY on Today, Udhar, Cash closing and the member pass (later phases): the **Hisaab strip**, a full-width band showing one amount in huge wide numerals with a thick chalk-line progress bar under it.
- Signature moment: after money is taken or a check-in succeeds, a chalk tick draws itself (SVG stroke animation) and the amount rolls up from 0 (~600 ms), with a short vibration (`navigator.vibrate(30)`) where supported.

## Files you may change
`frontend/src/index.css`, `src/App.css` (remove if unused), `src/theme/` (new: `tokens.css`, `palette.css`, `fonts.css`, `contrast.mjs` dev script), `src/components/ui/` (new), `src/components/feedback/*` (styles only), `src/components/PageSkeleton.tsx`, `ErrorBoundary.tsx`, `UpdateBanner.tsx` (styles only), `src/lib/formatters.ts`, `src/context/ThemeContext.tsx` (only to update `<meta name="theme-color">` on switch), `index.html` (fonts, theme-color), `package.json`, `src/App.tsx` (one DEV-only route), `src/pages/dev/Kit.tsx` (new), locale keys via the script.

## Step 1. Tokens and palette remap
- `src/theme/tokens.css`: the `--ak-*` variables for light (`:root`, `html.light`, `[data-theme="light"]`) and dark (`html.dark`, `[data-theme="dark"]`), plus Tailwind 4 `@theme` entries so classes like `bg-ak-surface`, `text-ak-ink`, `border-ak-line`, `text-ak-red`, `bg-ak-green-tint` exist.
- `src/theme/palette.css`: the palette remap above.
- Point the legacy variables (`--bg-main`, `--bg-card`, `--border-main`, `--text-*`, `--brand-red*`, `--semantic-*`) at the new tokens, so every `*-gym-*` class and `.btn-gym-*`/`.card-gym*` picks up Akhada automatically. Legacy classes keep working; no page edits.
- Import order in `index.css`: tailwind → fonts → tokens → palette → existing layers.

## Step 2. Fonts and type scale
- Install the font package, `src/theme/fonts.css` with the two subsets. Set `--font-sans` and `--font-display` to Anek Devanagari; keep `--font-mono`.
- Type utilities (in `@layer components`): `.ak-display` (hero numbers), `.ak-title` (page title 24/28), `.ak-section` (18/24), `.ak-body` (16), `.ak-small` (14), `.ak-tiny` (13, the minimum). Remap the existing `.text-gym-*` scale onto these sizes (raise `.text-gym-micro` from 11px to 13px).
- Base: inputs/select/textarea 16px under 640px, 15px above.

## Step 3. Formatters
In `src/lib/formatters.ts` keep every exported name and signature; change the output rules as described in "Numbers". Add `money(amount, lang)` (smart paise), `shortDate(date, lang)`, `relativeDay(date, lang)` ("Today", "Tomorrow", "In 3 days", "3 days ago" with t() keys `common.today`, `common.tomorrow`, `common.in_days`, `common.days_ago`), and `phoneDisplay(raw)` ("98200 12345"). Unit-test them with a tiny `node --test` file under `frontend/scripts/` or `src/lib/formatters.test.ts` run by Node (no new test framework).

## Step 4. UI kit (`src/components/ui/`, each file ≤ 120 lines, typed props, keyboard accessible, light + dark, uses tokens only)
`Button` (variants primary | secondary | ghost | danger; sizes main 52px | normal 44px; loading state; full-width option), `IconButton` (44px, required `label` for aria), `Field` (label above, hint, error below, `inputMode` numeric for phone/amount, 16px text), `MoneyField` (₹ prefix, Latin digits, quick chips +500 / +1000 / Full), `ChoiceChips` (single/multi, wraps, 44px), `Card` (+ `CardHeader`), `ListRow` (avatar or initials, 2 lines, one right-side value, one action; 64px min height), `StatusPill` (`active | ending | expired | frozen | due | paid | new` → colour + icon + word via t()), `StatTile` (label, value, small trend), `HisaabStrip` (amount, label, progress 0-1, optional split text), `SuccessTick` (the signature animation; `onDone`), `Sheet` (bottom sheet ≤ 640px, centred dialog above; focus trap; Escape and phone back button close it; reuse the logic from `confirmSheet`), `Tabs` (scrollable, 44px), `SearchBox` (debounce prop, clear button, voice slot left empty for Phase 16), `EmptyState` (icon, one sentence, one button), `Skeleton` (line, circle, block), `PageHeader` (icon + 1-3 word title + optional action), `StepHeader` (step x of y), `DataTable` (table ≥ 768px, stacked cards below; columns config).
Export them from `src/components/ui/index.ts`. Keep `lucide-react` for icons.

## Step 5. Kit page
`src/pages/dev/Kit.tsx`, route `/dev/kit` registered only when `import.meta.env.DEV` (lazy, so production bundles do not include it). Shows every component and state, a language switch (en/hi/mr) and a theme switch, plus the contrast table from `contrast.mjs`.

## Step 6. Restyle the Phase 05 pieces
Toast, confirm sheet, outbox panel, error boundary, page skeleton and update banner use the new tokens and kit (no API changes).

## Step 7. Check
- `npm run build` passes, `node scripts/i18n.mjs check` passes.
- Kit page correct at 320, 375, 768 and 1280 px, in en/hi/mr, light and dark; no clipped matras (check words like "प्रशिक्षक", "थकबाकी", "क्षमता"); every control ≥ 44px.
- Without editing them, open these pages at 375px in Marathi, light and dark, and confirm they are readable and calmer: Dashboard, Members, Attendance, Pending Payments, Member Portal (owner preview), Settings. Report anything that became worse.
- Run the contrast script; all pairs pass AA.
- Report sizes before/after; kit + tokens within the budget in rule 8; fonts ≤ 90 KB.
- If the browser tool is blocked again, say so plainly and list what you verified by build output and code only.

## Out of scope: write under "Needs follow-up"
Rebuilding pages with the kit (07-15), removing the remaining `[#hex]` classes and `text-[8-11px]` in pages (16), icons/illustrations for empty states beyond lucide, the marketing website.

## Before you finish
1. Paste the real build output lines and the i18n check result. If something fails, fix it or report it; never delete or weaken a check to make it pass.
2. Append to `docs/antigravity/PROGRESS.md`, at most 12 lines: phase 06, commit, before/after sizes, token names and the kit component list with one line on how to import them, formatter changes, contrast result, Needs follow-up, what you did NOT verify.
3. Stop. Do not start the next phase.
