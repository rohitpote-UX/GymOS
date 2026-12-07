import { useTranslation } from 'react-i18next';
import React, { useState } from 'react';
import { errorMessage } from '../../../api/client';
import { Button, Field, Sheet } from '../../../components/ui';

interface Props {
  open: boolean;
  onClose: () => void;
  defaultWeight?: string;
  onSave: (payload: Record<string, number | string | null>) => Promise<void>;
}

export const MeasurementsSheet: React.FC<Props> = ({
  open,
  onClose,
  defaultWeight = '',
  onSave,
}) => {
  const { t } = useTranslation();
  const [weight, setWeight] = useState(defaultWeight);
  const [fat, setFat] = useState('');
  const [chest, setChest] = useState('');
  const [waist, setWaist] = useState('');
  const [hips, setHips] = useState('');
  const [arms, setArms] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrMsg(null);
    setSaving(true);
    try {
      await onSave({
        weight_kg: weight ? Number(weight) : null,
        body_fat_percent: fat ? Number(fat) : null,
        chest_cm: chest ? Number(chest) : null,
        waist_cm: waist ? Number(waist) : null,
        hips_cm: hips ? Number(hips) : null,
        arms_cm: arms ? Number(arms) : null,
        notes,
      });
      onClose();
    } catch (err) {
      setErrMsg(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Sheet open={open} onClose={onClose} title={t('ui.record_body_measurements', 'Record Body Measurements')}>
      <form onSubmit={handleSubmit} className="space-y-3">
        {errMsg && (
          <div className="p-3 rounded-xl bg-ak-danger-tint border border-ak-line ak-small text-[var(--ak-danger-pill-ink)]">
            {errMsg}
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          <Field
            label={t('ui.weight_kg', 'Weight (kg)')}
            type="number"
            step="0.1"
            required
            value={weight}
            onChange={(e) => setWeight(e.target.value)}
            placeholder="72.5"
          />
          <Field
            label={t('ui.body_fat', 'Body Fat %')}
            type="number"
            step="0.1"
            value={fat}
            onChange={(e) => setFat(e.target.value)}
            placeholder="15.5"
          />
          <Field
            label={t('ui.chest_cm', 'Chest (cm)')}
            type="number"
            step="0.5"
            value={chest}
            onChange={(e) => setChest(e.target.value)}
            placeholder="100"
          />
          <Field
            label={t('ui.waist_cm', 'Waist (cm)')}
            type="number"
            step="0.5"
            value={waist}
            onChange={(e) => setWaist(e.target.value)}
            placeholder="82"
          />
          <Field
            label={t('ui.hips_cm', 'Hips (cm)')}
            type="number"
            step="0.5"
            value={hips}
            onChange={(e) => setHips(e.target.value)}
            placeholder="96"
          />
          <Field
            label={t('ui.arms_cm', 'Arms (cm)')}
            type="number"
            step="0.5"
            value={arms}
            onChange={(e) => setArms(e.target.value)}
            placeholder="36"
          />
        </div>

        <Field
          label={t('ui.notes', 'Notes')}
          type="text"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder={t('ui.morning_weigh_in', 'Morning weigh-in')}
        />

        <div className="flex items-center justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose}>
            {t('ui.cancel', 'Cancel')}
          </Button>
          <Button type="submit" loading={saving}>
            {t('ui.save_progress', 'Save Progress')}
          </Button>
        </div>
      </form>
    </Sheet>
  );
};

export default MeasurementsSheet;
