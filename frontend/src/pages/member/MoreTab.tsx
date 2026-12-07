import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Calendar,
  Download,
  HelpCircle,
  LogOut,
  Phone,
  Share2,
  Trash2,
  UserPlus,
  Utensils,
} from 'lucide-react';
import api, { errorMessage } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { openWhatsApp } from '../../lib/whatsapp';
import { LanguageSwitcher } from '../../components/LanguageSwitcher';
import { ThemeSwitcher } from '../../components/ThemeSwitcher';
import { Button, Card, Field, ListRow, Sheet } from '../../components/ui';
import { localName, mealTitle } from '../../lib/foodName';
import type { AttendanceStats, BootstrapProfile, TodayDietData } from './types';

interface Props {
  profile: BootstrapProfile;
  todayDiet: TodayDietData | null;
  attendance: AttendanceStats | null;
  onEnsureAttendance: () => void;
  onToggleMeal: (slot: string, current: boolean) => void;
  onNotice: (msg: string) => void;
}

export const MoreTab: React.FC<Props> = ({
  profile,
  todayDiet,
  attendance,
  onEnsureAttendance,
  onToggleMeal,
  onNotice,
}) => {
  const { t } = useTranslation();
  const { logout } = useAuth();

  const [inviteOpen, setInviteOpen] = useState(false);
  const [friendName, setFriendName] = useState('');
  const [friendPhone, setFriendPhone] = useState('');
  const [inviting, setInviting] = useState(false);
  const [inviteError, setInviteError] = useState<string | null>(null);

  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [privacyNote, setPrivacyNote] = useState('');
  const [sendingPrivacy, setSendingPrivacy] = useState(false);
  const [privacyError, setPrivacyError] = useState<string | null>(null);

  const [dietOpen, setDietOpen] = useState(false);
  const [checkinsOpen, setCheckinsOpen] = useState(false);

  const handleInviteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setInviteError(null);
    setInviting(true);
    try {
      const { data } = await api.post<{ message: string }>('/member-portal/invite-friend', {
        name: friendName.trim(),
        phone: friendPhone.trim(),
      });
      openWhatsApp(friendPhone.trim(), data.message);
      setInviteOpen(false);
      setFriendName('');
      setFriendPhone('');
      onNotice(t('member_app.invite_sent', 'Invite saved! Opening WhatsApp...'));
    } catch (err) {
      setInviteError(errorMessage(err));
    } finally {
      setInviting(false);
    }
  };

  const handleDataRequest = async (type: 'export' | 'delete') => {
    setPrivacyError(null);
    setSendingPrivacy(true);
    try {
      await api.post('/member-portal/data-request', { type, notes: privacyNote.trim() });
      setPrivacyOpen(false);
      setPrivacyNote('');
      onNotice(t('member_app.request_sent', 'Request sent to your gym team.'));
    } catch (err) {
      setPrivacyError(errorMessage(err));
    } finally {
      setSendingPrivacy(false);
    }
  };

  return (
    <div className="space-y-4">
      <Card variant="surface" padding="none" className="overflow-hidden divide-y divide-ak-line">
        <ListRow
          leading={<UserPlus className="w-5 h-5 text-ak-red" />}
          title={t('member_app.invite_friend', 'Invite a friend')}
          subtitle={t('member_app.invite_friend_desc', 'Share a free trial with a friend on WhatsApp')}
          chevron
          onClick={() => setInviteOpen(true)}
        />
        {todayDiet && (
          <ListRow
            leading={<Utensils className="w-5 h-5 text-ak-green" />}
            title={t('member_app.weekly_diet_btn', 'Full Diet Schedule')}
            subtitle={`${todayDiet.target_calories} kcal · ${todayDiet.meals.length} meals`}
            chevron
            onClick={() => setDietOpen(true)}
          />
        )}
        <ListRow
          leading={<Calendar className="w-5 h-5 text-ak-ink-2" />}
          title={t('member_app.recent_checkins', 'Recent Check-ins')}
          chevron
          onClick={() => {
            onEnsureAttendance();
            setCheckinsOpen(true);
          }}
        />
        <ListRow
          leading={<Download className="w-5 h-5 text-ak-ink-2" />}
          title={t('member_app.data_privacy', 'Download or delete my data')}
          chevron
          onClick={() => setPrivacyOpen(true)}
        />
        <Link to="/support" className="block">
          <ListRow
            leading={<HelpCircle className="w-5 h-5 text-ak-ink-2" />}
            title={t('member_app.help_support', 'Help & Support')}
            chevron
          />
        </Link>
        {profile.gym_phone && (
          <a href={`tel:${profile.gym_phone}`} className="block">
            <ListRow
              leading={<Phone className="w-5 h-5 text-ak-ink-2" />}
              title={t('member_app.call_gym', 'Call Gym Desk')}
              subtitle={profile.gym_phone}
              chevron
            />
          </a>
        )}
      </Card>

      <Card variant="surface" padding="md" className="space-y-3">
        <h3 className="ak-small font-semibold text-ak-muted">
          {t('member_app.app_settings', 'Language & Display')}
        </h3>
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <LanguageSwitcher variant="pill" />
          <ThemeSwitcher variant="pill" />
        </div>
      </Card>

      <Button
        variant="secondary"
        fullWidth
        onClick={() => logout()}
        icon={<LogOut className="w-4 h-4" />}
      >
        {t('member_app.sign_out', 'Sign Out')}
      </Button>

      {/* Invite Friend Sheet */}
      <Sheet
        open={inviteOpen}
        onClose={() => setInviteOpen(false)}
        title={t('member_app.invite_friend', 'Invite a friend')}
      >
        <form onSubmit={handleInviteSubmit} className="space-y-4">
          {inviteError && (
            <div className="p-3 rounded-xl bg-ak-danger-tint border border-ak-line ak-small text-[var(--ak-danger-pill-ink)]">
              {inviteError}
            </div>
          )}
          <Field
            label={t('member_app.friend_name', "Friend's Name")}
            value={friendName}
            onChange={(e) => setFriendName(e.target.value)}
            required
          />
          <Field
            label={t('member_app.friend_phone', "Friend's Mobile Number")}
            type="tel"
            inputMode="numeric"
            value={friendPhone}
            onChange={(e) => setFriendPhone(e.target.value)}
            placeholder="9820011223"
            required
          />
          <Button type="submit" fullWidth loading={inviting} icon={<Share2 className="w-4 h-4" />}>
            {t('member_app.send_invite_whatsapp', 'Invite & Open WhatsApp')}
          </Button>
        </form>
      </Sheet>

      {/* Data Request Sheet */}
      <Sheet
        open={privacyOpen}
        onClose={() => setPrivacyOpen(false)}
        title={t('member_app.data_privacy', 'Download or delete my data')}
      >
        <div className="space-y-4">
          {privacyError && (
            <div className="p-3 rounded-xl bg-ak-danger-tint border border-ak-line ak-small text-[var(--ak-danger-pill-ink)]">
              {privacyError}
            </div>
          )}
          <Field
            label={t('member_app.notes_optional', 'Reason or note (optional)')}
            value={privacyNote}
            onChange={(e) => setPrivacyNote(e.target.value)}
          />
          <div className="space-y-2">
            <Button
              variant="secondary"
              fullWidth
              loading={sendingPrivacy}
              onClick={() => handleDataRequest('export')}
              icon={<Download className="w-4 h-4" />}
            >
              {t('member_app.request_download', 'Request Data Copy')}
            </Button>
            <Button
              variant="danger"
              fullWidth
              loading={sendingPrivacy}
              onClick={() => handleDataRequest('delete')}
              icon={<Trash2 className="w-4 h-4" />}
            >
              {t('member_app.request_delete', 'Request Account Deletion')}
            </Button>
          </div>
        </div>
      </Sheet>

      {/* Full Diet Schedule Sheet */}
      <Sheet
        open={dietOpen}
        onClose={() => setDietOpen(false)}
        title={todayDiet?.title || t('member_app.weekly_diet_btn', 'Full Diet Schedule')}
      >
        <div className="space-y-3">
          {todayDiet?.meals.map((slot) => (
            <Card key={slot.slot} variant="sunken" padding="sm" className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="ak-body font-semibold text-ak-ink">{mealTitle(slot, t)}</p>
                  <p className="ak-small text-ak-muted tabular-nums">{slot.time}</p>
                </div>
                <Button
                  size="sm"
                  variant={slot.is_completed ? 'secondary' : 'primary'}
                  onClick={() => onToggleMeal(slot.slot, slot.is_completed)}
                >
                  {slot.is_completed ? 'Done' : 'Mark Done'}
                </Button>
              </div>
              {slot.items.map((item, idx) => (
                <div key={idx} className="flex justify-between gap-2 ak-small text-ak-ink-2">
                  <span>
                    {localName(item)} ({item.quantity})
                  </span>
                  <span className="tabular-nums shrink-0">{item.calories} kcal</span>
                </div>
              ))}
            </Card>
          ))}
        </div>
      </Sheet>

      {/* Recent Checkins Sheet */}
      <Sheet
        open={checkinsOpen}
        onClose={() => setCheckinsOpen(false)}
        title={t('member_app.recent_checkins', 'Recent Check-ins')}
      >
        {!attendance?.recent_logs || attendance.recent_logs.length === 0 ? (
          <p className="ak-small text-ak-muted py-4 text-center">{t('ui.no_check_ins_recorded_yet', 'No check-ins recorded yet.')}</p>
        ) : (
          <div className="rounded-xl border border-ak-line divide-y divide-ak-line overflow-hidden">
            {attendance.recent_logs.map((log) => (
              <ListRow key={log.id} title={log.check_in_at} subtitle={log.branch_name} />
            ))}
          </div>
        )}
      </Sheet>
    </div>
  );
};

export default MoreTab;
