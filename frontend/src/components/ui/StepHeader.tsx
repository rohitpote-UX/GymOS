import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { ArrowLeft } from 'lucide-react';
import { IconButton } from './IconButton';

export interface StepHeaderProps {
  step: number;
  total: number;
  title: string;
  onBack?: () => void;
  right?: ReactNode;
  className?: string;
}

export function StepHeader({
  step,
  total,
  title,
  onBack,
  right,
  className = '',
}: StepHeaderProps) {
  const { t } = useTranslation();
  const pct = total > 0 ? Math.max(0, Math.min(100, (step / total) * 100)) : 0;

  return (
    <div className={['flex flex-col gap-2.5', className].join(' ')}>
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          {onBack && (
            <IconButton
              label={t('common.back')}
              variant="ghost"
              icon={<ArrowLeft className="w-5 h-5" />}
              onClick={onBack}
              className="-ml-2"
            />
          )}
          <div className="min-w-0">
            <div className="ak-tiny font-semibold text-ak-muted tabular-nums">
              {t('ui.step_of', { step, total })}
            </div>
            <h2 className="ak-section text-ak-ink truncate">{title}</h2>
          </div>
        </div>
        {right && <div className="shrink-0">{right}</div>}
      </div>

      <div className="h-1.5 w-full rounded-full bg-ak-sunken overflow-hidden">
        <div
          className="h-full rounded-full bg-ak-red-solid transition-[width] duration-200"
          style={{ width: `${Math.round(pct)}%` }}
        />
      </div>
    </div>
  );
}
