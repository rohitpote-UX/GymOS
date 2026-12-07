import { useTranslation } from 'react-i18next';
import { Loader2, Search, X } from 'lucide-react';
import { IconButton } from './IconButton';
import { VoiceButton } from '../../features/help/VoiceButton';

export interface SearchBoxProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  loading?: boolean;
  autoFocus?: boolean;
  onSubmit?: () => void;
  className?: string;
}

export function SearchBox({
  value,
  onChange,
  placeholder,
  loading = false,
  autoFocus = false,
  onSubmit,
  className = '',
}: SearchBoxProps) {
  const { t } = useTranslation();
  const label = placeholder ?? t('common.search');

  return (
    <div
      className={[
        'flex items-center gap-2 min-h-[48px] pl-3.5 pr-1.5 rounded-xl bg-ak-surface border border-ak-line',
        'focus-within:border-ak-red focus-within:ring-2 focus-within:ring-ak-red/20 transition-colors',
        className,
      ].join(' ')}
    >
      <Search className="w-4 h-4 text-ak-muted shrink-0" aria-hidden="true" />
      <input
        type="search"
        value={value}
        autoFocus={autoFocus}
        placeholder={label}
        aria-label={label}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && onSubmit) onSubmit();
        }}
        className="w-full min-w-0 bg-transparent text-ak-ink placeholder:text-ak-muted text-[16px] sm:text-[15px] focus:outline-none py-2"
      />
      {loading ? (
        <Loader2 className="w-4 h-4 text-ak-muted animate-spin mr-2.5 shrink-0" aria-label={t('ui.loading')} />
      ) : value ? (
        <IconButton
          label={t('ui.clear')}
          icon={<X className="w-4 h-4" />}
          onClick={() => onChange('')}
        />
      ) : (
        <VoiceButton onText={onChange} />
      )}
    </div>
  );
}
