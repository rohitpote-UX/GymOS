import React from 'react';

export interface LinePoint {
  label: string;
  value: number;
}

interface Props {
  points: LinePoint[];
  ariaLabel: string;
}

export const Line: React.FC<Props> = ({ points, ariaLabel }) => {
  if (points.length === 0) return null;
  const w = 320;
  const h = 96;
  const padX = 8;
  const padY = 10;
  const max = Math.max(1, ...points.map((p) => p.value));
  const stepX = points.length > 1 ? (w - padX * 2) / (points.length - 1) : 0;

  const coords = points.map((p, i) => {
    const x = padX + i * stepX;
    const y = h - padY - (p.value / max) * (h - padY * 2);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });

  return (
    <svg
      role="img"
      aria-label={ariaLabel}
      viewBox={`0 0 ${w} ${h}`}
      className="w-full h-24 overflow-visible"
    >
      <line
        x1={padX}
        y1={h - padY}
        x2={w - padX}
        y2={h - padY}
        stroke="var(--ak-line)"
        strokeWidth="1"
      />
      <polyline
        fill="none"
        stroke="var(--ak-green)"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={coords.join(' ')}
      />
      {points.map((p, i) => {
        if (p.value === 0) return null;
        const x = padX + i * stepX;
        const y = h - padY - (p.value / max) * (h - padY * 2);
        return <circle key={p.label} cx={x} cy={y} r={2.5} fill="var(--ak-green)" />;
      })}
    </svg>
  );
};

export default Line;
