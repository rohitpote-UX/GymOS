import type { ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowLeft } from 'lucide-react';
import { IconButton } from './IconButton';

export interface PageHeaderProps {
  title: string;
  subtitle?: string;
  backTo?: string | (() => void);
  action?: ReactNode;
  badge?: ReactNode;
  className?: string;
}

export function PageHeader({
  title,
  subtitle,
  backTo,
  action,
  badge,
  className = '',
}: PageHeaderProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();

  const handleBack = () => {
    if (typeof backTo === 'function') backTo();
    else if (typeof backTo === 'string') navigate(backTo);
  };

  return (
    <header className={['flex flex-wrap items-start justify-between gap-3', className].join(' ')}>
      <div className="flex items-start gap-2 min-w-0 flex-1 basis-48">
        {backTo && (
          <IconButton
            label={t('common.back')}
            variant="surface"
            icon={<ArrowLeft className="w-5 h-5" />}
            onClick={handleBack}
            className="-ml-1"
          />
        )}
        <div className="min-w-0 pt-0.5">
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="ak-title text-ak-ink break-words">{title}</h1>
            {badge}
          </div>
          {subtitle && <p className="ak-small text-ak-muted mt-0.5 truncate">{subtitle}</p>}
        </div>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </header>
  );
}
