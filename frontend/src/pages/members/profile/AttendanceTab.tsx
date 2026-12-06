import { useTranslation } from 'react-i18next';
import { Card } from '../../../components/ui';
import { formatDateTime } from '../../../lib/formatters';
import type { MemberDetail } from '../types';

interface AttendanceTabProps {
  member: MemberDetail;
}

export default function AttendanceTab({ member }: AttendanceTabProps) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const rows = member.attendance || [];

  if (rows.length === 0) {
    return (
      <Card padding="md">
        <p className="ak-small text-ak-muted">{t('members.no_attendance')}</p>
      </Card>
    );
  }

  return (
    <Card padding="none" className="overflow-hidden">
      <div className="px-4 py-3 border-b border-ak-line">
        <h3 className="ak-small font-semibold text-ak-muted">{t('members.tab_attendance')}</h3>
      </div>
      <div className="divide-y divide-ak-line">
        {rows.map((att) => (
          <div key={att.id} className="px-4 py-3 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="ak-small font-medium text-ak-ink tabular-nums">
                {formatDateTime(att.check_in_at, lang)}
              </div>
              <div className="ak-tiny text-ak-muted capitalize">
                {att.method.replace('_', ' ')}
                {att.branch?.name ? ` · ${att.branch.name}` : ''}
              </div>
            </div>
            <span className="ak-tiny text-ak-muted tabular-nums shrink-0">
              {att.check_out_at ? formatDateTime(att.check_out_at, lang) : '—'}
            </span>
          </div>
        ))}
      </div>
    </Card>
  );
}
