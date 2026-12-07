import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Building2,
  Camera,
  Dumbbell,
  Megaphone,
  MoreHorizontal,
  Sparkles,
  Users,
  Wrench,
  Zap,
} from 'lucide-react';
import api, { errorMessage } from '../../api/client';
import { toast } from '../../components/feedback/feedbackStore';
import { Button, ChoiceChips, Field, MoneyField, Sheet } from '../../components/ui';

export const EXPENSE_CATEGORIES = [
  { value: 'rent', key: 'expenses.cat_rent', fallback: 'Rent', icon: Building2 },
  { value: 'salaries', key: 'expenses.cat_salaries', fallback: 'Salary', icon: Users },
  { value: 'electricity', key: 'expenses.cat_electricity', fallback: 'Light bill', icon: Zap },
  { value: 'maintenance', key: 'expenses.cat_maintenance', fallback: 'Repair', icon: Wrench },
  { value: 'cleaning', key: 'expenses.cat_cleaning', fallback: 'Cleaning', icon: Sparkles },
  { value: 'marketing', key: 'expenses.cat_marketing', fallback: 'Marketing', icon: Megaphone },
  { value: 'equipment', key: 'expenses.cat_equipment', fallback: 'Equipment', icon: Dumbbell },
  { value: 'other', key: 'expenses.cat_other', fallback: 'Other', icon: MoreHorizontal },
] as const;

async function resizeReceiptImage(file: File): Promise<File> {
  return new Promise((resolve) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      const maxDim = 1280;
      let { width, height } = img;
      if (width <= maxDim && height <= maxDim && file.size <= 1.8 * 1024 * 1024) {
        resolve(file);
        return;
      }
      const scale = Math.min(1, maxDim / Math.max(width, height));
      width = Math.round(width * scale);
      height = Math.round(height * scale);
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(file);
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);
      canvas.toBlob(
        (blob) => {
          if (!blob) {
            resolve(file);
            return;
          }
          resolve(new File([blob], 'bill.jpg', { type: 'image/jpeg' }));
        },
        'image/jpeg',
        0.82
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(file);
    };
    img.src = url;
  });
}

interface Props {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
}

export const AddExpenseSheet: React.FC<Props> = ({ open, onClose, onSaved }) => {
  const { t } = useTranslation();

  const [amount, setAmount] = useState<number | ''>('');
  const [category, setCategory] = useState<string>('electricity');
  const [title, setTitle] = useState('');
  const [paymentMode, setPaymentMode] = useState<'cash' | 'upi' | 'bank_transfer'>('cash');
  const [notes, setNotes] = useState('');
  const [repeatMonthly, setRepeatMonthly] = useState(false);
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);

  const reset = () => {
    setAmount('');
    setCategory('electricity');
    setTitle('');
    setPaymentMode('cash');
    setNotes('');
    setRepeatMonthly(false);
    setReceiptFile(null);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const resized = await resizeReceiptImage(file);
    setReceiptFile(resized);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!amount || Number(amount) <= 0) return;

    const selectedCat = EXPENSE_CATEGORIES.find((c) => c.value === category);
    const effectiveTitle =
      title.trim() || t(selectedCat?.key || 'expenses.cat_other', selectedCat?.fallback || 'Expense');

    setSaving(true);
    try {
      const form = new FormData();
      form.append('amount', String(Number(amount)));
      form.append('category', category);
      form.append('title', effectiveTitle);
      form.append('payment_mode', paymentMode);
      form.append('expense_date', new Date().toISOString().slice(0, 10));
      form.append('repeat_monthly', repeatMonthly ? '1' : '0');
      if (notes.trim()) form.append('notes', notes.trim());
      if (receiptFile) form.append('receipt', receiptFile);

      await api.post('/expenses', form, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      toast.success(t('common.saved', 'Saved'));
      reset();
      onSaved();
      onClose();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Sheet open={open} onClose={onClose} title={t('expenses.add_expense', 'Add expense')}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <MoneyField
          label={t('common.amount', 'Amount')}
          value={amount}
          onChange={setAmount}
          presets={[100, 500, 1000]}
          required
        />

        <div className="space-y-2">
          <span className="ak-small font-semibold text-ak-ink-2 block">{t('ui.category', 'Category')}</span>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {EXPENSE_CATEGORIES.map((cat) => {
              const Icon = cat.icon;
              const active = category === cat.value;
              return (
                <button
                  key={cat.value}
                  type="button"
                  onClick={() => setCategory(cat.value)}
                  className={`min-h-[52px] px-3 py-2 rounded-xl border flex items-center gap-2 ak-small font-semibold cursor-pointer transition-colors ${
                    active
                      ? 'bg-ak-red-solid text-white border-transparent'
                      : 'bg-ak-surface text-ak-ink border-ak-line hover:bg-ak-sunken'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{t(cat.key, cat.fallback)}</span>
                </button>
              );
            })}
          </div>
        </div>

        <Field
          label={t('ui.note_bill_name', 'Note / Bill Name')}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder={t('ui.e_g_monthly_mseb_bill', 'e.g. Monthly MSEB bill')}
        />

        <div className="space-y-1.5">
          <span className="ak-small font-semibold text-ak-ink-2 block">{t('ui.paid_by', 'Paid by')}</span>
          <ChoiceChips
            value={paymentMode}
            onChange={(v) => setPaymentMode(v)}
            options={[
              { value: 'cash', label: 'Cash' },
              { value: 'upi', label: 'UPI' },
              { value: 'bank_transfer', label: 'Bank' },
            ]}
          />
        </div>

        <Field
          label={t('ui.extra_notes', 'Extra notes')}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder={t('ui.optional_details', 'Optional details')}
        />

        <label className="flex items-center justify-between gap-3 p-3 rounded-xl bg-ak-sunken border border-ak-line cursor-pointer">
          <span className="ak-small font-semibold text-ak-ink">
            {t('expenses.repeat_monthly', 'Repeat every month')}
          </span>
          <input
            type="checkbox"
            checked={repeatMonthly}
            onChange={(e) => setRepeatMonthly(e.target.checked)}
            className="w-5 h-5 accent-ak-red cursor-pointer"
          />
        </label>

        <label className="flex items-center justify-center gap-2 min-h-[44px] px-3 py-2.5 rounded-xl border border-dashed border-ak-line-strong text-ak-ink-2 hover:bg-ak-sunken cursor-pointer ak-small font-semibold">
          <Camera className="w-4 h-4 shrink-0" />
          <span>{receiptFile ? receiptFile.name : t('expenses.bill_photo', 'Photo of bill (optional)')}</span>
          <input
            type="file"
            accept="image/*"
            capture="environment"
            onChange={handleFileChange}
            className="hidden"
          />
        </label>

        <Button
          type="submit"
          size="lg"
          fullWidth
          loading={saving}
          disabled={!amount || Number(amount) <= 0}
        >
          {t('common.save', 'Save')}
        </Button>
      </form>
    </Sheet>
  );
};

export default AddExpenseSheet;
