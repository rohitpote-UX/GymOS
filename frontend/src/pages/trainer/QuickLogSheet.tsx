import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import api, { errorMessage } from '../../api/client';
import { toast } from '../../components/feedback/feedbackStore';
import { Button, Field, Sheet } from '../../components/ui';

interface Props {
  open: boolean;
  memberId: number | null;
  memberName: string;
  initialWeight?: number | null;
  onClose: () => void;
  onSaved: () => void;
}

export const QuickLogSheet: React.FC<Props> = ({
  open,
  memberId,
  memberName,
  initialWeight,
  onClose,
  onSaved,
}) => {
  const { t } = useTranslation();
  const [weightKg, setWeightKg] = useState(initialWeight ? String(initialWeight) : '');
  const [waistCm, setWaistCm] = useState('');
  const [bodyFat, setBodyFat] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!memberId) return;
    if (!weightKg && !waistCm && !bodyFat) {
      toast.error(t('trainer.enter_measurement', 'Enter weight or waist'));
      return;
    }

    setSaving(true);
    try {
      await api.post('/trainer-portal/log-progress', {
        member_id: memberId,
        weight_kg: weightKg ? Number(weightKg) : null,
        waist_cm: waistCm ? Number(waistCm) : null,
        body_fat_percent: bodyFat ? Number(bodyFat) : null,
        notes: notes.trim() || null,
      });
      toast.success(t('common.saved', 'Saved'));
      setNotes('');
      onSaved();
      onClose();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={t('trainer.log_progress', 'Log weight / waist')}
      subtitle={memberName}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <Field
            label={t('trainer.weight_kg', 'Weight (kg)')}
            type="number"
            step="0.1"
            min="20"
            max="300"
            value={weightKg}
            onChange={(e) => setWeightKg(e.target.value)}
            placeholder="70.5"
          />
          <Field
            label={t('trainer.waist_cm', 'Waist (cm)')}
            type="number"
            step="0.5"
            min="30"
            max="200"
            value={waistCm}
            onChange={(e) => setWaistCm(e.target.value)}
            placeholder="82"
          />
        </div>

        <Field
          label={t('trainer.body_fat_pct', 'Body fat (%) — optional')}
          type="number"
          step="0.1"
          min="3"
          max="60"
          value={bodyFat}
          onChange={(e) => setBodyFat(e.target.value)}
          placeholder="18"
        />

        <Field
          label={t('common.notes', 'Notes')}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder={t('trainer.progress_note_hint', 'Felt strong today')}
        />

        <Button type="submit" size="lg" fullWidth loading={saving}>
          {t('common.save', 'Save')}
        </Button>
      </form>
    </Sheet>
  );
};

export default QuickLogSheet;
