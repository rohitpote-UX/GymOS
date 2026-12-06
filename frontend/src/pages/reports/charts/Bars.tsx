import React from 'react';

export interface BarDatum {
  label: string;
  value: number;
  hint?: string;
}

interface Props {
  data: BarDatum[];
  ariaLabel: string;
}

export const Bars: React.FC<Props> = ({ data, ariaLabel }) => {
  if (data.length === 0) return null;
  const max = Math.max(1, ...data.map((d) => d.value));
  const rowHeight = 28;
  const height = data.length * rowHeight + 8;

  return (
    <svg
      role="img"
      aria-label={ariaLabel}
      viewBox={`0 0 320 ${height}`}
      className="w-full h-auto overflow-visible"
    >
      {data.map((item, idx) => {
        const y = idx * rowHeight + 4;
        const barW = Math.max(4, Math.round((item.value / max) * 180));
        return (
          <g key={`${item.label}-${idx}`} transform={`translate(0, ${y})`}>
            <text
              x={0}
              y={14}
              fontSize="11"
              fill="var(--ak-ink-2)"
              fontFamily="var(--ak-font-sans)"
            >
              {item.label.slice(0, 18)}
            </text>
            <rect
              x={115}
              y={4}
              width={barW}
              height={14}
              rx={4}
              fill="var(--ak-ink)"
              fillOpacity={0.85}
            />
            {item.hint && (
              <text
                x={318}
                y={14}
                textAnchor="end"
                fontSize="10"
                fill="var(--ak-muted)"
                fontFamily="var(--ak-font-sans)"
              >
                {item.hint}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
};

export default Bars;
