#!/usr/bin/env node

function hexToRgb(hex) {
  const clean = hex.replace('#', '').trim();
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const num = parseInt(full, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function luminance(hex) {
  const [r, g, b] = hexToRgb(hex).map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(fg, bg) {
  const l1 = luminance(fg);
  const l2 = luminance(bg);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

// "Iron & Signal" palette (theme/tokens.css). Every pair must reach WCAG AA 4.5:1.
export const AKHADA_PAIRS = [
  { mode: 'light', name: 'ink on page', fg: '#0F1216', bg: '#F3F4F6', min: 4.5 },
  { mode: 'light', name: 'ink on card', fg: '#0F1216', bg: '#FFFFFF', min: 4.5 },
  { mode: 'light', name: 'ink on sunken', fg: '#0F1216', bg: '#EEF0F3', min: 4.5 },
  { mode: 'light', name: 'ink-2 on page', fg: '#3A404A', bg: '#F3F4F6', min: 4.5 },
  { mode: 'light', name: 'muted on card', fg: '#5F6670', bg: '#FFFFFF', min: 4.5 },
  { mode: 'light', name: 'muted on page', fg: '#5F6670', bg: '#F3F4F6', min: 4.5 },
  { mode: 'light', name: 'muted on sunken', fg: '#5F6670', bg: '#EEF0F3', min: 4.5 },
  { mode: 'light', name: 'white on red button', fg: '#FFFFFF', bg: '#D92332', min: 4.5 },
  { mode: 'light', name: 'white on red hover', fg: '#FFFFFF', bg: '#B81B25', min: 4.5 },
  { mode: 'light', name: 'red text on card', fg: '#D92332', bg: '#FFFFFF', min: 4.5 },
  { mode: 'light', name: 'red text on page', fg: '#D92332', bg: '#F3F4F6', min: 4.5 },
  { mode: 'light', name: 'red pill', fg: '#B01C25', bg: '#FDECEC', min: 4.5 },
  { mode: 'light', name: 'green on card', fg: '#0E7A4E', bg: '#FFFFFF', min: 4.5 },
  { mode: 'light', name: 'green pill', fg: '#0B6B44', bg: '#E3F5EC', min: 4.5 },
  { mode: 'light', name: 'amber on card', fg: '#B45309', bg: '#FFFFFF', min: 4.5 },
  { mode: 'light', name: 'amber pill', fg: '#92400E', bg: '#FEF1DF', min: 4.5 },
  { mode: 'light', name: 'danger on card', fg: '#B42318', bg: '#FFFFFF', min: 4.5 },
  { mode: 'light', name: 'info on card', fg: '#2558C9', bg: '#FFFFFF', min: 4.5 },
  { mode: 'light', name: 'info pill', fg: '#1E47A3', bg: '#E8EFFD', min: 4.5 },
  { mode: 'light', name: 'slate-500 text on card', fg: '#6B7380', bg: '#FFFFFF', min: 4.5 },
  { mode: 'dark', name: 'ink on page', fg: '#F2F4F7', bg: '#0B0D10', min: 4.5 },
  { mode: 'dark', name: 'ink on card', fg: '#F2F4F7', bg: '#14171C', min: 4.5 },
  { mode: 'dark', name: 'ink-2 on card', fg: '#C5CBD3', bg: '#14171C', min: 4.5 },
  { mode: 'dark', name: 'muted on card', fg: '#949CA8', bg: '#14171C', min: 4.5 },
  { mode: 'dark', name: 'muted on sunken', fg: '#949CA8', bg: '#1B1F25', min: 4.5 },
  { mode: 'dark', name: 'red text on card', fg: '#FF4B55', bg: '#14171C', min: 4.5 },
  { mode: 'dark', name: 'white on red button', fg: '#FFFFFF', bg: '#D92332', min: 4.5 },
  { mode: 'dark', name: 'red pill', fg: '#FF8A90', bg: '#3A1418', min: 4.5 },
  { mode: 'dark', name: 'green on card', fg: '#34D399', bg: '#14171C', min: 4.5 },
  { mode: 'dark', name: 'green pill', fg: '#6EE7B7', bg: '#0F2A20', min: 4.5 },
  { mode: 'dark', name: 'amber on card', fg: '#FBBF24', bg: '#14171C', min: 4.5 },
  { mode: 'dark', name: 'amber pill', fg: '#FCD34D', bg: '#33240A', min: 4.5 },
  { mode: 'dark', name: 'danger on card', fg: '#F87171', bg: '#14171C', min: 4.5 },
  { mode: 'dark', name: 'info on card', fg: '#7AA7FF', bg: '#14171C', min: 4.5 },
  { mode: 'dark', name: 'info pill', fg: '#A5C4FF', bg: '#14213D', min: 4.5 },
  { mode: 'iron', name: 'ink on hero', fg: '#F2F4F7', bg: '#12151A', min: 4.5 },
  { mode: 'iron', name: 'muted on hero', fg: '#949CA8', bg: '#12151A', min: 4.5 },
  { mode: 'iron', name: 'muted on sidebar', fg: '#949CA8', bg: '#14171C', min: 4.5 },
];

const isMain = typeof process !== 'undefined' && process.argv?.[1]?.endsWith('contrast.mjs');
if (isMain) {
  let failures = 0;
  console.log('Mode   | Pair                                   | FG      | BG      | Ratio | Min  | Pass');
  console.log('-------+----------------------------------------+---------+---------+-------+------+-----');
  for (const p of AKHADA_PAIRS) {
    const ratio = contrastRatio(p.fg, p.bg);
    const pass = ratio >= p.min;
    if (!pass) failures++;
    console.log(
      `${p.mode.padEnd(6)} | ${p.name.padEnd(38)} | ${p.fg} | ${p.bg} | ${ratio.toFixed(2).padStart(5)} | ${p.min.toFixed(1)}  | ${pass ? 'PASS' : 'FAIL'}`
    );
  }
  if (failures > 0) {
    console.error(`\nContrast check FAILED: ${failures} pair(s) below minimum.`);
    process.exit(1);
  }
  console.log(`\nAll ${AKHADA_PAIRS.length} Akhada contrast pairs passed WCAG AA.`);
}
