import React from 'react';
import { useTranslation } from 'react-i18next';
import { QRCodeSVG } from 'qrcode.react';
import { CheckCircle2, RefreshCw } from 'lucide-react';
import { useMemberPass } from '../../features/pass/useMemberPass';
import { formatDate } from '../../lib/formatters';
import { Button, Card, StatusPill } from '../../components/ui';
import type { BootstrapProfile } from './types';

interface Props {
  profile: BootstrapProfile;
  onEnlarge: () => void;
  onOpenRenew: () => void;
}

export const PassTab: React.FC<Props> = ({ profile, onEnlarge, onOpenRenew }) => {
  const { t, i18n } = useTranslation();
  const { value: passValue } = useMemberPass(profile.id, profile.member_code);

  const statusKind = !profile.valid_today
    ? 'expired'
    : profile.days_left <= 7
    ? 'ending'
    : 'active';

  return (
    <div className="space-y-4">
      <Card variant="hero" padding="lg" className="space-y-6">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="ak-small text-ak-muted">
              {profile.gym_name || t('common.app_title', 'Gym Business OS')}
              {profile.branch_name ? ` · ${profile.branch_name}` : ''}
            </p>
            <h2 className="ak-h1 text-ak-ink mt-1 truncate">{profile.name}</h2>
          </div>
          <StatusPill
            status={statusKind}
            dot
            label={
              profile.valid_today
                ? t('fitness_dashboard.active_member', 'Active')
                : t('fitness_dashboard.expired_member', 'Expired')
            }
          />
        </div>

        <div className="flex flex-col items-center justify-center py-2 space-y-3">
          <button
            type="button"
            onClick={onEnlarge}
            className="p-3.5 rounded-2xl bg-white border border-ak-line cursor-pointer hover:opacity-95 transition-opacity"
            aria-label={t('member_app.tap_to_enlarge', 'Tap QR to enlarge')}
          >
            <QRCodeSVG value={passValue} size={184} level="H" includeMargin={false} />
          </button>

          <p className="font-mono text-2xl font-bold text-ak-ink tabular-nums">
            {profile.member_code}
          </p>
          <p className="ak-small text-ak-muted text-center">
            {t('member_app.show_at_desk', 'Show this at the desk')} ·{' '}
            {t('member_app.tap_to_enlarge', 'Tap QR to enlarge')}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3 p-3.5 rounded-xl bg-ak-sunken border border-ak-line">
          <div>
            <span className="ak-small text-ak-muted block">{t('ui.active_plan', 'Active Plan')}</span>
            <span className="ak-body font-semibold text-ak-ink block mt-0.5 truncate">
              {profile.plan || 'No Active Plan'}
            </span>
          </div>
          <div>
            <span className="ak-small text-ak-muted block">{t('ui.valid_until', 'Valid Until')}</span>
            <span className="ak-body font-semibold text-ak-ink tabular-nums block mt-0.5">
              {profile.end_date ? formatDate(profile.end_date, i18n.language) : '—'}
            </span>
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 pt-2 border-t border-ak-line flex-wrap">
          {profile.due > 0 ? (
            <span className="ak-small font-semibold text-ak-red tabular-nums">
              {t('member_app.total_due', 'Total Due')}: ₹
              {Number(profile.due).toLocaleString('en-IN')}
            </span>
          ) : (
            <span className="ak-small font-semibold text-ak-green flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4" />
              {t('ui.all_dues_cleared', 'All Dues Cleared')}
            </span>
          )}

          <Button size="sm" variant="primary" onClick={onOpenRenew} icon={<RefreshCw className="w-4 h-4" />}>
            {t('member_app.ask_to_renew', 'Ask to renew')}
          </Button>
        </div>
      </Card>
    </div>
  );
};

export default PassTab;
