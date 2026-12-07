import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { money, shortDate } from '../../lib/formatters';
import { Card } from '../../components/ui';

export interface TrendPoint {
  date: string;
  collections: number;
}

interface MiniBarChartProps {
  data: TrendPoint[];
}

export function MiniBarChart({ data }: MiniBarChartProps) {
  const { t, i18n } = useTranslation();
  const [selectedIdx, setSelectedIdx] = useState<number>(Math.max(0, data.length - 1));
  const lang = i18n.language;

  if (data.length === 0) return null;

  const avg = data.reduce((acc, d) => acc + d.collections, 0) / data.length;
  const maxVal = Math.max(1, avg, ...data.map((d) => d.collections));
  const active = data[Math.min(selectedIdx, data.length - 1)] ?? data[data.length - 1];

  const width = 600;
  const height = 140;
  const padTop = 10;
  const padBottom = 8;
  const chartH = height - padTop - padBottom;
  const slotW = width / data.length;
  const barW = Math.max(8, slotW - 5);
  const avgY = padTop + chartH - (avg / maxVal) * chartH;

  return (
    <Card padding="md" className="space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div className="ak-small font-semibold text-ak-ink tabular-nums">
          {shortDate(active.date, lang)}: <span className="font-bold">{money(active.collections, lang)}</span>
        </div>
        <div className="ak-tiny text-ak-muted tabular-nums">
          {t('today.avg_line', { amount: money(avg, lang) })}
        </div>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-36 overflow-visible select-none"
        role="group"
        aria-label={t('today.sec_trend_sub')}
      >
        <line
          x1={0}
          y1={avgY}
          x2={width}
          y2={avgY}
          stroke="var(--ak-ink-2)"
          strokeWidth="1.5"
          strokeDasharray="4 4"
          strokeOpacity="0.45"
        />

        {data.map((point, idx) => {
          const h = Math.max(3, (point.collections / maxVal) * chartH);
          const x = idx * slotW + (slotW - barW) / 2;
          const y = padTop + chartH - h;
          const isToday = idx === data.length - 1;
          const isSelected = idx === selectedIdx;

          const fill = isToday
            ? 'var(--ak-red-solid)'
            : isSelected
              ? 'var(--ak-ink)'
              : 'var(--ak-muted)';

          return (
            <g
              key={point.date}
              role="button"
              tabIndex={0}
              aria-label={`${shortDate(point.date, lang)}: ${money(point.collections, lang)}`}
              onClick={() => setSelectedIdx(idx)}
              onMouseEnter={() => setSelectedIdx(idx)}
              onFocus={() => setSelectedIdx(idx)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setSelectedIdx(idx);
                }
              }}
              className="cursor-pointer focus:outline-none"
            >
              <rect x={idx * slotW} y={0} width={slotW} height={height} fill="transparent" />
              <rect
                x={x}
                y={y}
                width={barW}
                height={h}
                rx={3}
                fill={fill}
                fillOpacity={isToday || isSelected ? 1 : 0.8}
              />
            </g>
          );
        })}
      </svg>

      <div className="flex items-center justify-between ak-tiny text-ak-muted">
        <span>{shortDate(data[0].date, lang)}</span>
        <span className="hidden sm:inline">{t('today.tap_bar_hint')}</span>
        <span>{shortDate(data[data.length - 1].date, lang)}</span>
      </div>

      {/* Screen-reader accessible fallback table */}
      <table className="sr-only">
        <caption>{t('today.sec_trend')}</caption>
        <thead>
          <tr>
            <th>{t('ui.date', 'Date')}</th>
            <th>{t('today.collections')}</th>
          </tr>
        </thead>
        <tbody>
          {data.map((d) => (
            <tr key={d.date}>
              <td>{shortDate(d.date, lang)}</td>
              <td>{money(d.collections, lang)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}
