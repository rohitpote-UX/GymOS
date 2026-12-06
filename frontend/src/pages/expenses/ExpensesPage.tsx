import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, Plus, X } from 'lucide-react';
import api, { errorMessage } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { confirmSheet, toast } from '../../components/feedback/feedbackStore';
import { money, shortDate } from '../../lib/formatters';
import { Button, Card, EmptyState, PageHeader, SkeletonCard, StatTile } from '../../components/ui';
import { AddExpenseSheet } from './AddExpenseSheet';
import { ExpenseRow, type ExpenseRecord } from './ExpenseRow';

export const ExpensesPage: React.FC = () => {
  const { t, i18n } = useTranslation();
  const { user, activeBranchId } = useAuth();

  const perms = user?.permissions || [];
  const canManage =
    user?.role === 'gym_owner' || user?.role === 'super_admin' || perms.includes('expenses.manage');

  const [expenses, setExpenses] = useState<ExpenseRecord[]>([]);
  const [drafts, setDrafts] = useState<ExpenseRecord[]>([]);
  const [monthTotal, setMonthTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [addOpen, setAddOpen] = useState(false);

  const monthFrom = useMemo(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`;
  }, []);

  const loadExpenses = useCallback(async () => {
    try {
      setLoading(true);
      const params: Record<string, string | number> = { from: monthFrom, per_page: 50 };
      if (activeBranchId) params.branch_id = activeBranchId;

      const [mainRes, draftsRes] = await Promise.all([
        api.get('/expenses', { params }),
        api.get('/expenses', { params: { drafts: 1, per_page: 25, ...(activeBranchId ? { branch_id: activeBranchId } : {}) } }),
      ]);

      setExpenses(mainRes.data.expenses?.data || []);
      setMonthTotal(Number(mainRes.data.summary?.total_amount || 0));
      setDrafts(draftsRes.data.expenses?.data || []);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [activeBranchId, monthFrom]);

  useEffect(() => {
    loadExpenses();
  }, [loadExpenses]);

  const handleDelete = async (exp: ExpenseRecord) => {
    const ok = await confirmSheet({
      title: t('expenses.confirm_delete', 'Delete this expense?'),
      message: `${exp.title} (${money(Number(exp.amount), i18n.language)})`,
      confirmText: t('common.delete', 'Delete'),
      danger: true,
    });
    if (!ok) return;

    try {
      await api.delete(`/expenses/${exp.id}`);
      toast.success(t('common.saved', 'Saved'));
      loadExpenses();
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  const handleConfirmDraft = async (draft: ExpenseRecord) => {
    try {
      await api.post(`/expenses/${draft.id}/confirm`, {});
      toast.success(t('common.saved', 'Saved'));
      loadExpenses();
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  const handleSkipDraft = async (draft: ExpenseRecord) => {
    try {
      await api.delete(`/expenses/${draft.id}`);
      loadExpenses();
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  const groupedByDay = useMemo(() => {
    const map = new Map<string, ExpenseRecord[]>();
    for (const item of expenses) {
      const dateKey = String(item.expense_date).slice(0, 10);
      const list = map.get(dateKey) || [];
      list.push(item);
      map.set(dateKey, list);
    }
    return Array.from(map.entries());
  }, [expenses]);

  return (
    <div className="p-4 md:p-6 max-w-4xl mx-auto space-y-4">
      <PageHeader
        title={t('expenses.title', 'Expenses')}
        action={
          canManage ? (
            <Button onClick={() => setAddOpen(true)} icon={<Plus className="w-4 h-4" />}>
              {t('expenses.add_expense', 'Add expense')}
            </Button>
          ) : undefined
        }
      />

      <StatTile
        label={t('expenses.this_month_total', 'Spent this month')}
        value={money(monthTotal, i18n.language)}
      />

      {drafts.length > 0 && canManage && (
        <Card variant="surface" padding="md" className="space-y-3 border-ak-amber">
          <h2 className="ak-body font-semibold text-ak-ink">
            {t('money.bills_to_confirm', {
              count: drafts.length,
              defaultValue: `${drafts.length} bills to confirm`,
            })}
          </h2>
          <div className="rounded-xl border border-ak-line divide-y divide-ak-line overflow-hidden">
            {drafts.map((d) => (
              <div key={d.id} className="p-3 bg-ak-surface flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="ak-body font-semibold text-ak-ink truncate">{d.title}</p>
                  <p className="ak-small text-ak-muted tabular-nums">
                    {money(Number(d.amount), i18n.language)} · {d.payment_mode}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <Button
                    size="sm"
                    onClick={() => handleConfirmDraft(d)}
                    icon={<Check className="w-4 h-4" />}
                  >
                    {t('money.confirm_bill', 'Confirm')}
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => handleSkipDraft(d)}
                    icon={<X className="w-4 h-4" />}
                  >
                    {t('money.skip_bill', 'Skip')}
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {loading ? (
        <SkeletonCard />
      ) : groupedByDay.length === 0 ? (
        <EmptyState
          title={t('expenses.title', 'Expenses')}
          description={t('money.nothing_today', 'No entries yet')}
        />
      ) : (
        <div className="space-y-4">
          {groupedByDay.map(([day, rows]) => (
            <div key={day} className="space-y-2">
              <h3 className="ak-small font-semibold text-ak-muted px-1">
                {shortDate(day, i18n.language)}
              </h3>
              <Card variant="surface" padding="none" className="overflow-hidden divide-y divide-ak-line">
                {rows.map((exp) => (
                  <ExpenseRow
                    key={exp.id}
                    expense={exp}
                    canManage={canManage}
                    onDelete={handleDelete}
                  />
                ))}
              </Card>
            </div>
          ))}
        </div>
      )}

      <AddExpenseSheet open={addOpen} onClose={() => setAddOpen(false)} onSaved={loadExpenses} />
    </div>
  );
};

export default ExpensesPage;
