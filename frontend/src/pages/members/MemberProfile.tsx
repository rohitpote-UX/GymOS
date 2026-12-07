import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Camera, Clock, Copy, Loader2, MoreVertical, PauseCircle, PlayCircle, RotateCcw, Send, Smartphone, X, XCircle } from 'lucide-react';
import api, { errorMessage } from '../../api/client';
import { Button, Card, ChoiceChips, Field, IconButton, PageHeader, Sheet, SkeletonCard, StatusPill, Tabs, type TabItem } from '../../components/ui';
import { toast } from '../../components/feedback/feedbackStore';
import { money, phoneDisplay } from '../../lib/formatters';
import { openWhatsApp } from '../../lib/whatsapp';
import { getMemberInitials, resolveMemberStatus } from './memberStatus';
import type { MemberDetail, ProfileTabKey } from './types';
import AttendanceTab from './profile/AttendanceTab';
import FitnessTab from './profile/FitnessTab';
import OverviewTab from './profile/OverviewTab';
import PaymentsTab from './profile/PaymentsTab';

interface MemberProfileProps {
  member: MemberDetail | null;
  loading: boolean;
  isRouteMode: boolean;
  activeTab: ProfileTabKey;
  setActiveTab: (tab: ProfileTabKey) => void;
  photoUploading: boolean;
  canManage: boolean;
  canRecordPayments: boolean;
  canFreeze: boolean;
  onClose: () => void;
  onOpenRenew: () => void;
  onOpenCollect: () => void;
  onOpenFreeze: () => void;
  onUnfreeze: (membershipId: number) => void;
  onOpenExtend: () => void;
  onOpenCancel: () => void;
  onUploadPhoto: (file: File) => void;
  onSendWhatsApp: (member: MemberDetail) => void;
}

export default function MemberProfile({
  member, loading, isRouteMode, activeTab, setActiveTab, photoUploading,
  canManage, canRecordPayments, canFreeze, onClose, onOpenRenew, onOpenCollect,
  onOpenFreeze, onUnfreeze, onOpenExtend, onOpenCancel, onUploadPhoto, onSendWhatsApp,
}: MemberProfileProps) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const lang = i18n.language;
  const fileRef = useRef<HTMLInputElement>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [accessOpen, setAccessOpen] = useState(false);
  const [accessPhone, setAccessPhone] = useState('');
  const [accessLang, setAccessLang] = useState<'en' | 'hi' | 'mr'>('en');
  const [accessLoading, setAccessLoading] = useState(false);
  const [accessResult, setAccessResult] = useState<{ url: string; message: string } | null>(null);
  const [dnmOverride, setDnmOverride] = useState<boolean | null>(null);
  const [dnmSaving, setDnmSaving] = useState(false);

  if (loading && !member) {
    return (
      <div className="space-y-4">
        {isRouteMode && <PageHeader title={t('members.page_title')} backTo="/members" />}
        <SkeletonCard />
        <SkeletonCard />
      </div>
    );
  }
  if (!member) return null;

  const fullName = `${member.first_name} ${member.last_name || ''}`.trim();
  const avatarSrc = member.photo_url || member.photo_data;
  const initials = getMemberInitials(member.first_name, member.last_name, fullName);
  const due = Number(member.due_breakdown?.total ?? member.outstanding_balance ?? 0);
  const activePlan = member.current_membership || member.active_membership;
  const statusInfo = resolveMemberStatus({
    status: member.status,
    days_left: member.days_left,
    valid_today: member.valid_today,
    due,
  });
  const statusLabel = statusInfo.daysLeft !== undefined ? t(statusInfo.labelKey, { count: statusInfo.daysLeft }) : t(statusInfo.labelKey);
  const isActivePass = activePlan?.status === 'active';
  const isFrozenPass = activePlan?.status === 'frozen';

  const tabItems: TabItem<ProfileTabKey>[] = [
    { value: 'overview', label: t('members.tab_overview') },
    { value: 'payments', label: t('members.tab_payments'), count: member.payments_total ?? member.payments?.length },
    { value: 'attendance', label: t('members.tab_attendance'), count: member.attendance?.length },
    { value: 'fitness', label: t('members.tab_fitness') },
  ];

  return (
    <div className="space-y-4">
      {isRouteMode && (
        <PageHeader title={fullName} backTo="/members" />
      )}

      <Card padding="md" className="space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="relative shrink-0">
              <button
                type="button"
                disabled={!canManage || photoUploading}
                aria-label={canManage ? t('members.change_photo') : fullName}
                onClick={() => canManage && fileRef.current?.click()}
                className={[
                  'w-16 h-16 rounded-2xl bg-ak-sunken border border-ak-line flex items-center justify-center ak-title font-bold text-ak-ink overflow-hidden',
                  canManage ? 'cursor-pointer hover:opacity-90' : 'cursor-default',
                ].join(' ')}
              >
                {avatarSrc ? (
                  <img src={avatarSrc} alt="" className="w-full h-full object-cover" />
                ) : (
                  initials
                )}
              </button>
              {canManage && (
                <>
                  <input
                    ref={fileRef}
                    type="file"
                    accept="image/*"
                    capture="user"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) onUploadPhoto(f);
                      e.target.value = '';
                    }}
                  />
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-ak-surface border border-ak-line flex items-center justify-center text-ak-ink shadow-xs"
                  >
                    {photoUploading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Camera className="w-3.5 h-3.5" />}
                  </span>
                </>
              )}
            </div>

            <div className="min-w-0">
              {!isRouteMode && (
                <h2 className="ak-section font-bold text-ak-ink truncate">{fullName}</h2>
              )}
              <div className="ak-tiny text-ak-muted flex flex-wrap items-center gap-1.5">
                <span className="font-mono">{member.member_code}</span>
                <span>·</span>
                <span className="tabular-nums">{phoneDisplay(member.phone)}</span>
              </div>
              <div className="mt-1.5 flex flex-wrap items-center gap-2">
                <StatusPill status={statusInfo.kind} label={statusLabel} dot />
                <span className="ak-tiny text-ak-ink-2 truncate">
                  {activePlan?.plan?.name || t('members.no_plan')}
                </span>
              </div>
            </div>
          </div>

          {!isRouteMode && (
            <IconButton label={t('common.close')} icon={<X className="w-5 h-5" />} onClick={onClose} />
          )}
        </div>

        {due > 0 && (
          <div className="p-3.5 rounded-xl bg-ak-amber-tint border border-ak-line flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="ak-tiny font-semibold text-[var(--ak-amber-pill-ink)]">{t('members.filter_due')}</div>
              <div className="ak-title font-bold text-[var(--ak-amber-pill-ink)] tabular-nums">
                {money(due, lang)}
              </div>
              {member.due_breakdown && (member.due_breakdown.store > 0 || member.due_breakdown.credit > 0) && (
                <div className="ak-tiny text-ak-ink-2 tabular-nums">
                  {t('members.membership_dues')}: {money(member.due_breakdown.membership, lang)} · {t('members.store_dues')}: {money(member.due_breakdown.store, lang)}
                </div>
              )}
            </div>
            {canRecordPayments && (
              <Button variant="secondary" size="sm" onClick={() => navigate(`/counter?member_id=${member.id}&mode=due`)}>
                {t('members.take_fee')}
              </Button>
            )}
          </div>
        )}

        {(canRecordPayments || (canFreeze && activePlan) || canManage) && (
          <div className="flex items-center gap-2 flex-wrap">
            {canRecordPayments && (
              <Button
                variant="primary"
                size="lg"
                icon={<RotateCcw className="w-4 h-4" />}
                onClick={() => navigate(`/counter?member_id=${member.id}&mode=renew`)}
                className="flex-1 min-w-[140px]"
              >
                {t('members.renew')}
              </Button>
            )}
            {canRecordPayments && (
              <Button
                variant="secondary"
                size="lg"
                onClick={() => navigate(`/counter?member_id=${member.id}`)}
              >
                {t('members.take_fee')}
              </Button>
            )}
            {canManage && (
              <Button
                variant="secondary"
                size="lg"
                icon={<Smartphone className="w-4 h-4" />}
                onClick={() => {
                  setAccessPhone(member.phone || '');
                  setAccessLang(lang === 'hi' || lang === 'mr' ? lang : 'en');
                  setAccessResult(null);
                  setAccessOpen(true);
                }}
              >
                {t('member_app.send_app_access', 'Send app access')}
              </Button>
            )}
            {canFreeze && activePlan && (isActivePass || isFrozenPass) && (
              <div className="relative">
                <IconButton
                  label={t('members.more_actions')}
                  variant="surface"
                  icon={<MoreVertical className="w-5 h-5" />}
                  onClick={() => setMenuOpen((o) => !o)}
                />
                {menuOpen && (
                  <div
                    className="absolute right-0 top-12 z-20 w-52 rounded-xl bg-ak-surface border border-ak-line shadow-[var(--ak-shadow-float)] py-1.5"
                    onMouseLeave={() => setMenuOpen(false)}
                  >
                    {isActivePass && (
                      <button
                        type="button"
                        onClick={() => { setMenuOpen(false); onOpenFreeze(); }}
                        className="w-full min-h-[44px] px-3.5 flex items-center gap-2.5 ak-small text-ak-ink hover:bg-ak-sunken cursor-pointer text-left"
                      >
                        <PauseCircle className="w-4 h-4 text-ak-muted" />
                        <span>{t('members.freeze')}</span>
                      </button>
                    )}
                    {isFrozenPass && (
                      <button
                        type="button"
                        onClick={() => { setMenuOpen(false); onUnfreeze(activePlan.id); }}
                        className="w-full min-h-[44px] px-3.5 flex items-center gap-2.5 ak-small text-ak-ink hover:bg-ak-sunken cursor-pointer text-left"
                      >
                        <PlayCircle className="w-4 h-4 text-ak-muted" />
                        <span>{t('members.unfreeze')}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => { setMenuOpen(false); onOpenExtend(); }}
                      className="w-full min-h-[44px] px-3.5 flex items-center gap-2.5 ak-small text-ak-ink hover:bg-ak-sunken cursor-pointer text-left"
                    >
                      <Clock className="w-4 h-4 text-ak-muted" />
                      <span>{t('members.extend')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => { setMenuOpen(false); onOpenCancel(); }}
                      className="w-full min-h-[44px] px-3.5 flex items-center gap-2.5 ak-small text-[var(--ak-danger-pill-ink)] hover:bg-ak-sunken cursor-pointer text-left"
                    >
                      <XCircle className="w-4 h-4" />
                      <span>{t('members.cancel_plan')}</span>
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </Card>

      <Tabs items={tabItems} value={activeTab} onChange={setActiveTab} fullWidth />

      {canManage && (() => {
        const rawDnm = Boolean((member as unknown as { do_not_message?: boolean }).do_not_message);
        const doNotMsg = dnmOverride ?? rawDnm;
        return (
          <Card variant="surface" padding="sm">
            <label className="flex items-center justify-between gap-3 cursor-pointer min-h-[44px] px-1">
              <span className="ak-small font-semibold text-ak-ink">
                {t('members.do_not_message', 'Do not send reminders to this person')}
              </span>
              <input
                type="checkbox"
                checked={doNotMsg}
                disabled={dnmSaving}
                onChange={async (e) => {
                  const next = e.target.checked;
                  setDnmOverride(next);
                  setDnmSaving(true);
                  try {
                    await api.put(`/members/${member.id}/do-not-message`, { do_not_message: next });
                    toast.success(t('common.saved', 'Saved'));
                  } catch (err) {
                    setDnmOverride(!next);
                    toast.error(errorMessage(err));
                  } finally {
                    setDnmSaving(false);
                  }
                }}
                className="w-5 h-5 accent-ak-red cursor-pointer"
              />
            </label>
          </Card>
        );
      })()}

      {activeTab === 'overview' && <OverviewTab member={member} onSendWhatsApp={onSendWhatsApp} />}
      {activeTab === 'payments' && <PaymentsTab member={member} />}
      {activeTab === 'attendance' && <AttendanceTab member={member} />}
      {activeTab === 'fitness' && <FitnessTab member={member} />}

      <Sheet
        open={accessOpen}
        onClose={() => setAccessOpen(false)}
        title={t('member_app.send_app_access', 'Send app access')}
        subtitle={fullName}
      >
        <div className="space-y-4">
          <Field
            label={t('auth.enter_mobile', 'Mobile Number')}
            type="tel"
            inputMode="numeric"
            value={accessPhone}
            onChange={(e) => setAccessPhone(e.target.value)}
            placeholder="9820011223"
          />
          <div className="space-y-1.5">
            <span className="ak-small font-semibold text-ak-ink-2 block">{t('ui.language', 'Language')}</span>
            <ChoiceChips
              value={accessLang}
              onChange={(v) => setAccessLang(v)}
              options={[
                { value: 'en', label: 'English' },
                { value: 'hi', label: 'हिंदी' },
                { value: 'mr', label: 'मराठी' },
              ]}
            />
          </div>

          <Button
            fullWidth
            size="lg"
            loading={accessLoading}
            icon={<Send className="w-4 h-4" />}
            onClick={async () => {
              setAccessLoading(true);
              try {
                const { data } = await api.post<{ url: string; message: string }>(
                  `/members/${member.id}/app-access`,
                  { phone: accessPhone.trim(), language: accessLang }
                );
                setAccessResult(data);
                openWhatsApp(accessPhone.trim() || member.phone, data.message);
                toast.success(t('member_app.access_link_ready', 'App login link ready (valid 48 hours)'));
              } catch (err) {
                toast.error(errorMessage(err));
              } finally {
                setAccessLoading(false);
              }
            }}
          >
            {t('member_app.send_on_whatsapp', 'Send on WhatsApp')}
          </Button>

          {accessResult && (
            <div className="p-3 rounded-xl bg-ak-sunken border border-ak-line space-y-2">
              <p className="ak-small font-semibold text-ak-ink">
                {t('member_app.access_link_ready', 'App login link ready (valid 48 hours)')}
              </p>
              <p className="ak-small font-mono text-ak-ink-2 break-all">{accessResult.url}</p>
              <Button
                variant="secondary"
                size="sm"
                fullWidth
                icon={<Copy className="w-4 h-4" />}
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(accessResult.url);
                    toast.success(t('common.copied', 'Copied'));
                  } catch {
                    toast.error('Copy failed');
                  }
                }}
              >
                {t('member_app.copy_link', 'Copy link')}
              </Button>
            </div>
          )}
        </div>
      </Sheet>
    </div>
  );
}
