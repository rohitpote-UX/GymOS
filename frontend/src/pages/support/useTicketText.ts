import { useTranslation } from 'react-i18next';
import type { Priority, TicketStatus } from './types';

/** Plain words for ticket codes (category, priority, status). */
export function useTicketText() {
  const { t } = useTranslation();
  const category = (c: string) =>
    ({
      equipment: t('sup.c_equipment', 'Machine broken'),
      locker: t('sup.c_locker', 'Locker'),
      cleanliness: t('sup.c_clean', 'Cleanliness'),
      billing: t('sup.c_billing', 'Fees & bills'),
      trainer: t('sup.c_trainer', 'Trainer'),
      software_bug: t('sup.c_bug', 'App not working'),
      feature_request: t('sup.c_idea', 'Idea for the app'),
    })[c] ?? c;
  const priority = (p: Priority) =>
    ({
      low: t('sup.p_low', 'Low'),
      medium: t('sup.p_medium', 'Normal'),
      high: t('sup.p_high', 'High'),
      urgent: t('sup.p_urgent', 'Urgent'),
    })[p];
  const status = (s: TicketStatus) =>
    ({
      open: t('sup.s_open', 'New'),
      in_progress: t('sup.s_progress', 'Working on it'),
      resolved: t('sup.s_resolved', 'Fixed'),
      closed: t('sup.s_closed', 'Closed'),
    })[s];
  return { category, priority, status };
}
