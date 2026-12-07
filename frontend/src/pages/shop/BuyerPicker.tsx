import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import api from '../../api/client';
import { ChoiceChips, Field, ListRow, SearchBox } from '../../components/ui';
import { phoneDisplay } from '../../lib/formatters';

export interface Buyer {
  type: 'walk_in' | 'member';
  name: string;
  phone: string;
  memberId?: number;
  memberLabel?: string;
}

interface MemberHit {
  id: number;
  member_code: string;
  first_name: string;
  last_name?: string | null;
  phone: string;
}

/** Walk-in (name/phone optional) or a member (can keep a balance as udhar). */
export function BuyerPicker({ buyer, onChange }: { buyer: Buyer; onChange: (b: Buyer) => void }) {
  const { t } = useTranslation();
  const [query, setQuery] = useState('');
  const [hits, setHits] = useState<MemberHit[]>([]);

  useEffect(() => {
    if (buyer.type !== 'member' || query.trim().length < 2) {
      setHits([]);
      return;
    }
    const timer = setTimeout(() => {
      api
        .get('/members', { params: { search: query.trim(), per_page: 6 } })
        .then((res) => setHits(res.data.data || res.data.members?.data || []))
        .catch(() => setHits([]));
    }, 300);
    return () => clearTimeout(timer);
  }, [query, buyer.type]);

  return (
    <div className="space-y-3">
      <ChoiceChips
        label={t('shop.buyer', 'Who is buying')}
        value={buyer.type}
        onChange={(type) => onChange({ type, name: '', phone: '' })}
        options={[
          { value: 'walk_in', label: t('shop.walk_in', 'Walk-in') },
          { value: 'member', label: t('shop.member', 'Member') },
        ]}
      />
      {buyer.type === 'walk_in' ? (
        <div className="grid grid-cols-2 gap-2">
          <Field
            label={t('shop.name_optional', 'Name (optional)')}
            value={buyer.name}
            onChange={(e) => onChange({ ...buyer, name: e.target.value })}
          />
          <Field
            label={t('shop.phone_optional', 'Phone (optional)')}
            inputMode="numeric"
            value={buyer.phone}
            onChange={(e) => onChange({ ...buyer, phone: e.target.value.replace(/[^\d+]/g, '').slice(0, 13) })}
          />
        </div>
      ) : buyer.memberId ? (
        <ListRow
          title={buyer.memberLabel}
          subtitle={phoneDisplay(buyer.phone)}
          trailing={
            <button
              type="button"
              className="ak-small font-semibold text-ak-red underline cursor-pointer"
              onClick={() => onChange({ type: 'member', name: '', phone: '' })}
            >
              {t('shop.change', 'Change')}
            </button>
          }
        />
      ) : (
        <div className="space-y-1">
          <SearchBox value={query} onChange={setQuery} placeholder={t('shop.find_member', 'Name, phone or code')} />
          <div className="-mx-1">
            {hits.map((m) => {
              const label = `${m.first_name} ${m.last_name ?? ''}`.trim();
              return (
                <ListRow
                  key={m.id}
                  divided
                  title={label}
                  subtitle={`${m.member_code} · ${phoneDisplay(m.phone)}`}
                  onClick={() => onChange({ type: 'member', memberId: m.id, memberLabel: label, name: label, phone: m.phone })}
                />
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
