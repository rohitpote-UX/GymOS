import type { ReactNode } from 'react';
import { Card } from './Card';

export interface Column<T> {
  key: string;
  header: string;
  align?: 'left' | 'right';
  hideOnMobile?: boolean;
  render: (row: T) => ReactNode;
  className?: string;
}

export interface DataTableProps<T> {
  columns: Column<T>[];
  data: T[];
  keyExtractor: (row: T) => string | number;
  onRowClick?: (row: T) => void;
  emptyState?: ReactNode;
  mobileLayout?: 'cards' | 'scroll';
  className?: string;
}

export function DataTable<T>({
  columns,
  data,
  keyExtractor,
  onRowClick,
  emptyState,
  mobileLayout = 'cards',
  className = '',
}: DataTableProps<T>) {
  if (data.length === 0 && emptyState) return <>{emptyState}</>;

  const tableEl = (
    <div className={['rounded-2xl bg-ak-surface border border-ak-line overflow-x-auto', className].join(' ')}>
      <table className="w-full text-left border-collapse">
        <thead>
          <tr className="bg-ak-sunken border-b border-ak-line">
            {columns.map((col) => (
              <th
                key={col.key}
                className={[
                  'px-4 py-3 ak-tiny font-semibold text-ak-muted whitespace-nowrap',
                  col.align === 'right' ? 'text-right' : 'text-left',
                  col.className ?? '',
                ].join(' ')}
              >
                {col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-ak-line">
          {data.map((row) => (
            <tr
              key={keyExtractor(row)}
              onClick={onRowClick ? () => onRowClick(row) : undefined}
              className={onRowClick ? 'hover:bg-ak-sunken cursor-pointer transition-colors' : ''}
            >
              {columns.map((col) => (
                <td
                  key={col.key}
                  className={[
                    'px-4 py-3 ak-small text-ak-ink',
                    col.align === 'right' ? 'text-right tabular-nums' : 'text-left',
                    col.className ?? '',
                  ].join(' ')}
                >
                  {col.render(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );

  if (mobileLayout === 'scroll') return tableEl;

  const visibleCols = columns.filter((c) => !c.hideOnMobile);
  return (
    <>
      <div className={['md:hidden flex flex-col gap-2.5', className].join(' ')}>
        {data.map((row) => (
          <Card
            key={keyExtractor(row)}
            padding="sm"
            interactive={Boolean(onRowClick)}
            onClick={onRowClick ? () => onRowClick(row) : undefined}
          >
            <div className="flex flex-col gap-1.5">
              {visibleCols.map((col, idx) => (
                <div key={col.key} className="flex items-baseline justify-between gap-3">
                  {idx === 0 ? (
                    <div className="ak-body font-semibold text-ak-ink">{col.render(row)}</div>
                  ) : (
                    <>
                      <span className="ak-tiny text-ak-muted">{col.header}</span>
                      <span className={['ak-small text-ak-ink-2', col.align === 'right' ? 'tabular-nums font-semibold text-ak-ink' : ''].join(' ')}>
                        {col.render(row)}
                      </span>
                    </>
                  )}
                </div>
              ))}
            </div>
          </Card>
        ))}
      </div>
      <div className="hidden md:block">{tableEl}</div>
    </>
  );
}
