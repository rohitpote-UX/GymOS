import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { CheckCircle2, ChevronRight, Circle } from 'lucide-react';
import { Card, CardHeader } from '../../components/ui';

interface NewGymStepsProps {
  setup: { plans: number; members: number; qr: number };
}

export function NewGymSteps({ setup }: NewGymStepsProps) {
  const { t } = useTranslation();

  const steps = [
    { id: 'plan', done: setup.plans > 0, label: t('today.setup_step_plan'), to: '/plans' },
    { id: 'member', done: setup.members > 0, label: t('today.setup_step_member'), to: '/members?action=new' },
    { id: 'qr', done: setup.qr > 0, label: t('today.setup_step_qr'), to: '/attendance' },
  ];

  return (
    <Card padding="md">
      <CardHeader title={t('today.setup_title')} />
      <div className="space-y-2.5">
        {steps.map((step, index) => (
          <Link
            key={step.id}
            to={step.to}
            className="min-h-[56px] px-4 py-3 rounded-xl bg-ak-sunken hover:bg-ak-line/60 border border-ak-line flex items-center justify-between gap-3 transition-colors"
          >
            <div className="flex items-center gap-3 min-w-0">
              {step.done ? (
                <CheckCircle2 className="w-5 h-5 text-ak-green shrink-0" aria-hidden="true" />
              ) : (
                <Circle className="w-5 h-5 text-ak-muted shrink-0" aria-hidden="true" />
              )}
              <span className="ak-body font-semibold text-ak-ink truncate">
                {index + 1}. {step.label}
              </span>
            </div>
            <ChevronRight className="w-4 h-4 text-ak-muted shrink-0" aria-hidden="true" />
          </Link>
        ))}
      </div>
    </Card>
  );
}
