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

// Prompt seed muted light (#756C62) scores 4.37 on sunken (#EFEAE1), so --ak-muted uses #685F56 (5.16 on sunken, 6.25 on white).
// Prompt seed dark red (#F0483C) scores 4.65 on #1E1A17 surface and 3.97 with #FFFFFF button text; primary button bg uses #C8281E (5.56) in both modes while text/icons use #F0483C on dark surfaces.
export const AKHADA_PAIRS = [
  // Light mode
  { mode: 'light', name: 'ink on chalk (page)', fg: '#1A1613', bg: '#F7F4EE', min: 4.5 },
  { mode: 'light', name: 'ink on surface (card)', fg: '#1A1613', bg: '#FFFFFF', min: 4.5 },
  { mode: 'light', name: 'ink on sunken', fg: '#1A1613', bg: '#EFEAE1', min: 4.5 },
  { mode: 'light', name: 'ink-2 on chalk', fg: '#4A433C', bg: '#F7F4EE', min: 4.5 },
  { mode: 'light', name: 'ink-2 on surface', fg: '#4A433C', bg: '#FFFFFF', min: 4.5 },
  { mode: 'light', name: 'muted on surface', fg: '#685F56', bg: '#FFFFFF', min: 4.5 },
  { mode: 'light', name: 'muted on chalk', fg: '#685F56', bg: '#F7F4EE', min: 4.5 },
  { mode: 'light', name: 'muted on sunken', fg: '#685F56', bg: '#EFEAE1', min: 4.5 },
  { mode: 'light', name: 'white on red (primary btn)', fg: '#FFFFFF', bg: '#C8281E', min: 4.5 },
  { mode: 'light', name: 'white on red-hover', fg: '#FFFFFF', bg: '#A8201A', min: 4.5 },
  { mode: 'light', name: 'red on surface', fg: '#C8281E', bg: '#FFFFFF', min: 4.5 },
  { mode: 'light', name: 'red-hover on red-tint (pill)', fg: '#A8201A', bg: '#F9E3DF', min: 4.5 },
  { mode: 'light', name: 'green on surface', fg: '#0B7A4B', bg: '#FFFFFF', min: 4.5 },
  { mode: 'light', name: 'green on green-tint (pill)', fg: '#0B7A4B', bg: '#E1F2EA', min: 4.5 },
  { mode: 'light', name: 'white on green (btn)', fg: '#FFFFFF', bg: '#0B7A4B', min: 4.5 },
  { mode: 'light', name: 'amber on surface', fg: '#B45309', bg: '#FFFFFF', min: 4.5 },
  { mode: 'light', name: 'amber-deep on amber-tint (pill)', fg: '#92400E', bg: '#FCEBD7', min: 4.5 },
  { mode: 'light', name: 'danger on surface', fg: '#B42318', bg: '#FFFFFF', min: 4.5 },
  { mode: 'light', name: 'danger on red-tint', fg: '#9E1E14', bg: '#F9E3DF', min: 4.5 },
  { mode: 'light', name: 'info on surface', fg: '#1D5C8F', bg: '#FFFFFF', min: 4.5 },
  { mode: 'light', name: 'info on info-tint (pill)', fg: '#174B75', bg: '#E6F0F8', min: 4.5 },

  // Dark mode
  { mode: 'dark', name: 'ink on dark page', fg: '#F3EEE6', bg: '#14110F', min: 4.5 },
  { mode: 'dark', name: 'ink on dark surface', fg: '#F3EEE6', bg: '#1E1A17', min: 4.5 },
  { mode: 'dark', name: 'ink on dark sunken', fg: '#F3EEE6', bg: '#181512', min: 4.5 },
  { mode: 'dark', name: 'ink-2 on dark page', fg: '#CFC6BA', bg: '#14110F', min: 4.5 },
  { mode: 'dark', name: 'ink-2 on dark surface', fg: '#CFC6BA', bg: '#1E1A17', min: 4.5 },
  { mode: 'dark', name: 'muted on dark surface', fg: '#9C9184', bg: '#1E1A17', min: 4.5 },
  { mode: 'dark', name: 'muted on dark sunken', fg: '#9C9184', bg: '#181512', min: 4.5 },
  { mode: 'dark', name: 'white on dark btn-red', fg: '#FFFFFF', bg: '#C8281E', min: 4.5 },
  { mode: 'dark', name: 'red on dark surface', fg: '#F0483C', bg: '#1E1A17', min: 4.5 },
  { mode: 'dark', name: 'red-light on dark red-tint', fg: '#FF9B93', bg: '#3B1A17', min: 4.5 },
  { mode: 'dark', name: 'green on dark surface', fg: '#3CC48A', bg: '#1E1A17', min: 4.5 },
  { mode: 'dark', name: 'green-light on dark green-tint', fg: '#6FE0AF', bg: '#132D22', min: 4.5 },
  { mode: 'dark', name: 'amber on dark surface', fg: '#F2A33A', bg: '#1E1A17', min: 4.5 },
  { mode: 'dark', name: 'amber-light on dark amber-tint', fg: '#F7BD6B', bg: '#36230D', min: 4.5 },
  { mode: 'dark', name: 'danger on dark surface', fg: '#F26B5E', bg: '#1E1A17', min: 4.5 },
  { mode: 'dark', name: 'info on dark surface', fg: '#6FB1E6', bg: '#1E1A17', min: 4.5 },
  { mode: 'dark', name: 'info-light on dark info-tint', fg: '#96C9F0', bg: '#152736', min: 4.5 },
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
