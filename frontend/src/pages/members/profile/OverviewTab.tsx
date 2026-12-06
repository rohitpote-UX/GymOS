import { useTranslation } from 'react-i18next';
import { Dumbbell, MessageCircle, Phone, QrCode } from 'lucide-react';
import { Card, StatusPill } from '../../../components/ui';
import { money, phoneDisplay, shortDate } from '../../../lib/formatters';
import { resolveMemberStatus } from '../memberStatus';
import type { MemberDetail } from '../types';

interface OverviewTabProps {
  member: MemberDetail;
  onSendWhatsApp: (member: MemberDetail) => void;
}

export default function OverviewTab({ member, onSendWhatsApp }: OverviewTabProps) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const memberships = member.memberships || [];

  return (
    <div className="space-y-4">
      <Card padding="md" className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="ak-small font-semibold text-ak-muted">{t('members.tab_overview')}</h3>
          <div className="flex items-center gap-2">
            <a
              href={`tel:${member.phone}`}
              className="min-h-[44px] px-3 rounded-xl bg-ak-sunken border border-ak-line inline-flex items-center gap-1.5 ak-small font-semibold text-ak-ink hover:bg-ak-line/40 transition-colors"
            >
              <Phone className="w-4 h-4" aria-hidden="true" />
              <span>{t('members.call')}</span>
            </a>
            <button
              type="button"
              onClick={() => onSendWhatsApp(member)}
              className="min-h-[44px] px-3 rounded-xl bg-ak-sunken border border-ak-line inline-flex items-center gap-1.5 ak-small font-semibold text-ak-ink hover:bg-ak-line/40 transition-colors cursor-pointer"
            >
              <MessageCircle className="w-4 h-4" aria-hidden="true" />
              <span>{t('members.whatsapp')}</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 ak-small">
          <div>
            <span className="ak-tiny text-ak-muted block">{t('members.phone_label')}</span>
            <span className="text-ak-ink font-medium tabular-nums">{phoneDisplay(member.phone)}</span>
          </div>
          <div>
            <span className="ak-tiny text-ak-muted block">{t('members.email')}</span>
            <span className="text-ak-ink truncate block">{member.email || '—'}</span>
          </div>
          <div>
            <span className="ak-tiny text-ak-muted block">{t('members.gender')}</span>
            <span className="text-ak-ink capitalize">{member.gender || '—'}</span>
          </div>
          <div>
            <span className="ak-tiny text-ak-muted block">{t('members.joining_date')}</span>
            <span className="text-ak-ink tabular-nums">
              {member.joined_date ? shortDate(member.joined_date, lang) : '—'}
            </span>
          </div>
          {member.primary_branch?.name && (
            <div className="col-span-2">
              <span className="ak-tiny text-ak-muted block">{t('members.assigned_branch')}</span>
              <span className="text-ak-ink">{member.primary_branch.name}</span>
            </div>
          )}
        </div>
      </Card>

      <Card padding="md" className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-ak-sunken border border-ak-line text-ak-ink flex items-center justify-center shrink-0">
          <Dumbbell className="w-5 h-5" aria-hidden="true" />
        </div>
        <div className="min-w-0 flex-1">
          <span className="ak-tiny text-ak-muted block">{t('members.assigned_trainer')}</span>
          {member.trainer ? (
            <span className="ak-small font-semibold text-ak-ink truncate block">
              {member.trainer.name}
              {member.trainer.specialization ? ` · ${member.trainer.specialization}` : ''}
            </span>
          ) : (
            <span className="ak-small text-ak-muted">—</span>
          )}
        </div>
      </Card>

      <Card padding="md" className="space-y-3">
        <h3 className="ak-small font-semibold text-ak-muted">{t('members.membership_history')}</h3>
        {memberships.length === 0 ? (
          <p className="ak-small text-ak-muted">{t('members.no_plan')}</p>
        ) : (
          <div className="space-y-2.5">
            {memberships.map((sub) => {
              const st = resolveMemberStatus({ status: sub.status });
              return (
                <div key={sub.id} className="p-3 rounded-xl bg-ak-sunken border border-ak-line space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="ak-small font-semibold text-ak-ink truncate">
                        {sub.plan?.name || t('members.col_plan')}
                      </div>
                      <div className="ak-tiny text-ak-muted tabular-nums">
                        {shortDate(sub.start_date, lang)} – {shortDate(sub.end_date, lang)}
                      </div>
                    </div>
                    <StatusPill status={st.kind} label={t(st.labelKey)} />
                  </div>
                  <div className="flex flex-wrap gap-x-4 gap-y-1 ak-tiny text-ak-ink-2 tabular-nums">
                    <span>{t('members.total_billed')}: {money(sub.final_price, lang)}</span>
                    <span>{t('members.total_paid')}: {money(sub.price_paid, lang)}</span>
                    {Number(sub.balance_due) > 0 && (
                      <span className="font-semibold text-[var(--ak-amber-pill-ink)]">
                        {t('members.filter_due')}: {money(sub.balance_due, lang)}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      <Card padding="md" className="flex items-center gap-3">
        <div className="w-12 h-12 rounded-xl bg-ak-sunken border border-ak-line flex items-center justify-center text-ak-ink shrink-0">
          <QrCode className="w-6 h-6" aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <div className="ak-small font-semibold text-ak-ink">{t('members.tab_qr')}</div>
          <div className="ak-tiny font-mono text-ak-muted">{member.member_code}</div>
        </div>
      </Card>
    </div>
  );
}
