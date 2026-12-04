# THEME: "Iron & Signal" (the rulebook every screen follows)

Simple, professional, modern. Graphite "iron" neutrals, ONE signal-red accent, dark hero cards for the one number that matters. The pattern award-winning gym sites use: black and white base, one strong colour (Gymbox, FIT&YOU, Kinective, Precision Run).
Source of truth: `frontend/src/theme/tokens.css` (colours, cards, hero), `frontend/src/theme/palette.css` (Tailwind scales remapped), `frontend/src/index.css` (type scale `.ak-*`), kit in `frontend/src/components/ui/`. Contrast check: `node frontend/src/theme/contrast.mjs` (all pairs must pass AA).

## 1. Colours: use tokens, never hex
| Meaning | Light | Dark | Class |
|---|---|---|---|
| Page background | #F3F4F6 | #0B0D10 | `bg-ak-chalk` |
| Card | #FFFFFF | #14171C | `bg-ak-surface` (or `.ak-card`) |
| Well / hover / input | #EEF0F3 | #1B1F25 | `bg-ak-sunken` |
| Hairline | #E4E7EC | #262B33 | `border-ak-line` (hover: `border-ak-line-strong`) |
| Text | #0F1216 | #F2F4F7 | `text-ak-ink` |
| Secondary text | #3A404A | #C5CBD3 | `text-ak-ink-2` |
| Muted text | #5F6670 | #949CA8 | `text-ak-muted` |
| **Brand / main action / active** | #D92332 | #FF4B55 (text), #D92332 (fill) | `bg-ak-red-solid`, `text-ak-red` |
| Money received, good | #0E7A4E | #34D399 | `text-ak-green`, `bg-ak-green-tint` |
| Due, watch | #B45309 | #FBBF24 | `text-ak-amber`, `bg-ak-amber-tint` |
| Bad, error | #B42318 | #F87171 | `text-ak-danger`, `bg-ak-danger-tint` |
| Information | #2558C9 | #7AA7FF | `text-ak-info`, `bg-ak-info-tint` |
- Tokens switch light/dark by themselves: do NOT write `dark:` pairs for token colours.
- No `[#hex]` classes, no inline hex in styles, no new colours. Charts use `var(--ak-…)`.
- Colour never carries meaning alone: always colour + icon + word (`StatusPill`).

## 2. Buttons and actions
- ONE red primary action per screen (`<Button variant="primary">`, 52px for the main action, 44px otherwise).
- Other actions: `secondary` (white, hairline) or `ghost`. Destructive: `danger` + `confirmSheet`.
- **Green is never an action colour.** Green = "paid / received / done" status only. A "Collect fee" or "Save" button is red primary, not green.
- Links in text: `text-ak-red` with underline on hover.

## 3. Cards and surfaces
- Standard card: `.ak-card` or `<Card>`: radius 20px, 1px hairline, soft token shadow. Clickable: add `.ak-card-hover` (lift + stronger border on hover). Padding 16 / 20 (desktop 24).
- **Hero card** (`<Card variant="hero">`, `HisaabStrip`, classes `ak-iron ak-hero`): deep graphite gradient, soft red glow, faint grid. Use it for the ONE key money number on a screen only: Today collection, Udhar total, Cash closing expected cash, member pass. Never two hero cards side by side.
- Number tiles: `KpiTile` / `StatTile` with a tinted icon chip (`.ak-chip`) top right, label top left, value in `font-display font-extrabold tabular-nums`.
- Lists: `ListRow` (64px min): initials or icon chip, two lines, one value, one action.
- Status: `StatusPill` (tinted background + icon + word).
- Shadows: only `--ak-shadow-card`, `--ak-shadow-card-hover`, `--ak-shadow-float` (sheets, toasts, menus). No coloured glows (`shadow-red-500/40` etc.).
- Gradients: only the hero. No other `bg-gradient-*`.
- Radius: cards 20px, controls 12-14px, pills full. Avoid `rounded-3xl` and `rounded-lg` on cards.
- Desktop sidebar is dark iron (`ak-iron`). Blur (`backdrop-blur`) only on sticky bars and overlays.

## 4. Type
- One family: Anek Devanagari (Latin + Devanagari). Scale: `.ak-display` (hero numbers), `.ak-title` (page title), `.ak-section`, `.ak-body` (16px), `.ak-small` (14px), `.ak-tiny` (13px, the minimum anywhere).
- Sentence case. No `uppercase`, no `tracking-wide/wider/widest` (they break Marathi/Hindi and look shouty). `tracking-tight` only on big numbers.
- Weights: 400 body, 600 labels, 700 headings, 800 numbers. No `font-black`.
- Numbers: Latin digits, Indian grouping, `tabular-nums`, through `money()`, `formatNumber()`, `shortDate()`, `relativeDay()`. `font-mono` only for codes (member code, receipt/invoice number, pass code), never for amounts.
- Big tiles show whole rupees; exact paise on detail screens and receipts.

## 5. Layout and space
- Spacing 4/8/12/16/24/32. 24px between sections, 12px inside a section.
- Section = `SectionHeader`/`CardHeader`: 18px title + one muted line + optional link on the right.
- Phone first: one column, the most important card first, bottom bar always reachable. Desktop ≥ 1024px: 12-column grid, main content left (8), actions/lists right (4), max width 1280px.
- Tap targets ≥ 44px; main action 52px. Icons 16px in text, 20px in buttons and bars.

## 6. Motion
160-220 ms, transform/opacity only; card hover lift 1px; the `SuccessTick` after money or check-in. Respect `prefers-reduced-motion`.

## 7. Before you finish any screen
`npm run build` (includes the i18n check), `node src/theme/contrast.mjs`, `npm run theme:lint` (after Phase 07C creates it), and look at it at 375px and 1280px, light and dark, in Marathi.
