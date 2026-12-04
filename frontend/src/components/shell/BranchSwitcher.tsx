import { Check, MapPin } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../context/AuthContext';
import { ListRow, Sheet, StatusPill } from '../ui';

export interface BranchSwitcherProps {
  open: boolean;
  onClose: () => void;
}

export function BranchSwitcher({ open, onClose }: BranchSwitcherProps) {
  const { t } = useTranslation();
  const { user, activeBranchId, setActiveBranchId } = useAuth();
  const branches = user?.branches ?? [];

  if (branches.length <= 1) return null;

  return (
    <Sheet open={open} onClose={onClose} title={t('shell.select_branch')}>
      <div className="rounded-2xl border border-ak-line bg-ak-surface overflow-hidden">
        {branches.map((branch) => {
          const selected = branch.id === activeBranchId;
          return (
            <ListRow
              key={branch.id}
              divided
              leading={<MapPin className="w-4 h-4 text-ak-muted" />}
              title={branch.name}
              subtitle={branch.city || undefined}
              trailing={
                <div className="flex items-center gap-2">
                  {branch.is_primary && (
                    <StatusPill status="active" label={t('common.all', 'Main')} />
                  )}
                  {selected && <Check className="w-5 h-5 text-ak-red" aria-hidden="true" />}
                </div>
              }
              onClick={() => {
                setActiveBranchId(branch.id);
                onClose();
              }}
            />
          );
        })}
      </div>
    </Sheet>
  );
}
