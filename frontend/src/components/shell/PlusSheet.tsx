import type { LucideIcon } from 'lucide-react';
import { CalendarCheck, Receipt, ShoppingCart, TrendingDown, UserPlus } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth, type UserInfo } from '../../context/AuthContext';
import { isNavModuleActive } from '../../config/navigationConfig';
import { Sheet } from '../ui';

export interface PlusSheetProps {
  open: boolean;
  onClose: () => void;
}

interface PlusTile {
  id: string;
  labelKey: string;
  to: string;
  icon: LucideIcon;
  module?: string;
  permission?: string;
}

function hasPerm(user: UserInfo | null, perm?: string): boolean {
  if (!user) return false;
  if (!perm) return true;
  if (user.role === 'super_admin' || user.role === 'gym_owner') return true;
  const list = user.permissions ?? [];
  return list.includes('*') || list.includes(perm);
}

const TILES: PlusTile[] = [
  { id: 'new_member', labelKey: 'shell.new_member', to: '/members?action=new', icon: UserPlus, module: 'members', permission: 'members.manage' },
  { id: 'take_fee', labelKey: 'shell.take_fee', to: '/payments?action=new', icon: Receipt, module: 'finance', permission: 'payments.record' },
  { id: 'checkin', labelKey: 'shell.mark_checkin', to: '/attendance', icon: CalendarCheck, module: 'attendance', permission: 'attendance.record' },
  // Expenses.tsx does not read ?action=new yet, so navigate directly to /expenses
  { id: 'expense', labelKey: 'shell.add_expense', to: '/expenses', icon: TrendingDown, module: 'finance', permission: 'expenses.manage' },
  { id: 'sell', labelKey: 'shell.sell_item', to: '/pos', icon: ShoppingCart, module: 'pos_inventory', permission: 'pos.sell' },
];

export function PlusSheet({ open, onClose }: PlusSheetProps) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const navigate = useNavigate();

  const visible = TILES.filter(
    (tile) => isNavModuleActive(user, tile.module) && hasPerm(user, tile.permission),
  );

  return (
    <Sheet open={open} onClose={onClose} title={t('shell.plus_title')}>
      <div className="grid grid-cols-2 gap-3">
        {visible.map((tile) => {
          const Icon = tile.icon;
          const isSellFifth = visible.length === 5 && tile.id === 'sell';
          return (
            <button
              key={tile.id}
              type="button"
              onClick={() => {
                onClose();
                navigate(tile.to);
              }}
              className={[
                'min-h-[96px] p-4 rounded-2xl bg-ak-sunken hover:bg-ak-line/60 border border-ak-line',
                'flex flex-col items-start justify-between gap-2 text-left transition-colors cursor-pointer',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ak-red',
                isSellFifth ? 'col-span-2' : '',
              ].join(' ')}
            >
              <div className="w-10 h-10 rounded-xl bg-ak-red-tint text-[var(--ak-red-pill-ink)] flex items-center justify-center shrink-0">
                <Icon className="w-5 h-5" aria-hidden="true" />
              </div>
              <span className="ak-body font-bold text-ak-ink leading-tight">
                {t(tile.labelKey)}
              </span>
            </button>
          );
        })}
      </div>
    </Sheet>
  );
}
