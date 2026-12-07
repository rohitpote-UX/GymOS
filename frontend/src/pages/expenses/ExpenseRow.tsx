import React from 'react';
import { useTranslation } from 'react-i18next';
import { FileImage, Trash2 } from 'lucide-react';
import { money } from '../../lib/formatters';
import { IconButton, ListRow } from '../../components/ui';
import { EXPENSE_CATEGORIES } from './AddExpenseSheet';

export interface ExpenseRecord {
  id: number;
  category: string;
  title: string;
  amount: number;
  payment_mode: string;
  expense_date: string;
  notes?: string | null;
  receipt_url?: string | null;
  repeat_monthly?: boolean;
  is_draft?: boolean;
}

interface Props {
  expense: ExpenseRecord;
  canManage: boolean;
  onDelete: (expense: ExpenseRecord) => void;
}

export const ExpenseRow: React.FC<Props> = ({ expense, canManage, onDelete }) => {
  const { t, i18n } = useTranslation();
  const cat = EXPENSE_CATEGORIES.find((c) => c.value === expense.category);
  const Icon = cat?.icon ?? EXPENSE_CATEGORIES[EXPENSE_CATEGORIES.length - 1].icon;

  return (
    <ListRow
      leading={
        <div className="w-10 h-10 rounded-xl bg-ak-sunken text-ak-ink-2 flex items-center justify-center shrink-0">
          <Icon className="w-5 h-5" />
        </div>
      }
      title={expense.title}
      subtitle={`${t(cat?.key || 'expenses.cat_other', cat?.fallback || expense.category)} · ${expense.payment_mode.toUpperCase()}`}
      trailing={
        <div className="flex items-center gap-2">
          {expense.receipt_url && (
            <a
              href={expense.receipt_url}
              target="_blank"
              rel="noreferrer"
              className="p-1.5 text-ak-muted hover:text-ak-ink"
              title={t('ui.receipt_2', 'Receipt')}
            >
              <FileImage className="w-4 h-4" />
            </a>
          )}
          <span className="ak-body font-semibold text-ak-ink tabular-nums">
            -{money(Number(expense.amount), i18n.language)}
          </span>
          {canManage && (
            <IconButton
              label={t('common.delete', 'Delete')}
              variant="ghost"
              icon={<Trash2 className="w-4 h-4 text-ak-muted" />}
              onClick={() => onDelete(expense)}
            />
          )}
        </div>
      }
    />
  );
};

export default ExpenseRow;
