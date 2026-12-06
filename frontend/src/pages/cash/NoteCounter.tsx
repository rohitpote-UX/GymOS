import React from 'react';
import { useTranslation } from 'react-i18next';
import { Minus, Plus } from 'lucide-react';
import { money } from '../../lib/formatters';
import { Button, Card, MoneyField } from '../../components/ui';

export const NOTE_VALUES = ['500', '200', '100', '50', '20', '10'] as const;

export type DenominationsMap = {
  '500': number;
  '200': number;
  '100': number;
  '50': number;
  '20': number;
  '10': number;
  coins: number;
};

export const EMPTY_DENOMINATIONS: DenominationsMap = {
  '500': 0,
  '200': 0,
  '100': 0,
  '50': 0,
  '20': 0,
  '10': 0,
  coins: 0,
};

export function sumDenominations(d: DenominationsMap): number {
  return (
    d['500'] * 500 +
    d['200'] * 200 +
    d['100'] * 100 +
    d['50'] * 50 +
    d['20'] * 20 +
    d['10'] * 10 +
    (Number(d.coins) || 0)
  );
}

interface Props {
  denominations: DenominationsMap;
  onChangeDenominations: (next: DenominationsMap) => void;
  manualMode: boolean;
  onToggleManualMode: () => void;
  manualTotal: number | '';
  onChangeManualTotal: (val: number | '') => void;
}

export const NoteCounter: React.FC<Props> = ({
  denominations,
  onChangeDenominations,
  manualMode,
  onToggleManualMode,
  manualTotal,
  onChangeManualTotal,
}) => {
  const { t, i18n } = useTranslation();

  const total = manualMode ? Number(manualTotal) || 0 : sumDenominations(denominations);

  const adjustCount = (denom: (typeof NOTE_VALUES)[number], delta: number) => {
    const nextVal = Math.max(0, (denominations[denom] || 0) + delta);
    onChangeDenominations({ ...denominations, [denom]: nextVal });
  };

  const setCount = (denom: (typeof NOTE_VALUES)[number], raw: string) => {
    const parsed = Math.max(0, parseInt(raw || '0', 10) || 0);
    onChangeDenominations({ ...denominations, [denom]: parsed });
  };

  return (
    <div className="space-y-4">
      {manualMode ? (
        <Card variant="surface" padding="md" className="space-y-3">
          <MoneyField
            label={t('cash.counted_total', 'Counted total')}
            value={manualTotal}
            onChange={onChangeManualTotal}
            required
          />
          <button
            type="button"
            onClick={onToggleManualMode}
            className="ak-body-sm font-medium text-ak-red underline cursor-pointer"
          >
            {t('cash.count_notes_instead', 'Count notes instead')}
          </button>
        </Card>
      ) : (
        <Card variant="surface" padding="none" className="overflow-hidden divide-y divide-ak-line">
          {NOTE_VALUES.map((denom) => {
            const count = denominations[denom] || 0;
            const rowSum = count * Number(denom);
            return (
              <div key={denom} className="px-4 py-3 flex items-center justify-between gap-3">
                <div className="min-w-[76px]">
                  <div className="ak-body font-bold text-ak-ink tabular-nums">₹{denom}</div>
                  <div className="ak-tiny text-ak-muted tabular-nums">
                    {money(rowSum, i18n.language)}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    aria-label={`Decrease ₹${denom}`}
                    onClick={() => adjustCount(denom, -1)}
                    icon={<Minus className="w-4 h-4" />}
                  />
                  <input
                    type="number"
                    min={0}
                    inputMode="numeric"
                    value={count === 0 ? '' : count}
                    placeholder="0"
                    onChange={(e) => setCount(denom, e.target.value)}
                    className="w-16 min-h-[44px] text-center rounded-xl bg-ak-sunken border border-ak-line ak-body font-semibold text-ak-ink tabular-nums"
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    aria-label={`Increase ₹${denom}`}
                    onClick={() => adjustCount(denom, 1)}
                    icon={<Plus className="w-4 h-4" />}
                  />
                </div>
              </div>
            );
          })}

          <div className="px-4 py-3 flex items-center justify-between gap-3">
            <span className="ak-body font-semibold text-ak-ink">{t('cash.coins', 'Coins')}</span>
            <input
              type="number"
              min={0}
              inputMode="numeric"
              value={denominations.coins === 0 ? '' : denominations.coins}
              placeholder="₹0"
              onChange={(e) =>
                onChangeDenominations({
                  ...denominations,
                  coins: Math.max(0, parseInt(e.target.value || '0', 10) || 0),
                })
              }
              className="w-28 min-h-[44px] px-3 text-right rounded-xl bg-ak-sunken border border-ak-line ak-body font-semibold text-ak-ink tabular-nums"
            />
          </div>
        </Card>
      )}

      <Card variant="surface" padding="md" className="flex items-center justify-between gap-3">
        <div>
          <div className="ak-small text-ak-muted">{t('cash.counted_total', 'Counted total')}</div>
          <div className="ak-h1 font-bold text-ak-ink tabular-nums">{money(total, i18n.language)}</div>
        </div>
        {!manualMode && (
          <button
            type="button"
            onClick={onToggleManualMode}
            className="ak-body-sm font-medium text-ak-ink-2 underline cursor-pointer text-right"
          >
            {t('cash.type_total_instead', 'Just type the total instead')}
          </button>
        )}
      </Card>
    </div>
  );
};

export default NoteCounter;
