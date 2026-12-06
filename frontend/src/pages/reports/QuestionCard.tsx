import React from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { Card } from '../../components/ui';

interface Props {
  question: string;
  answer: string;
  hint?: string;
  expanded: boolean;
  onToggle: () => void;
  children?: React.ReactNode;
}

export const QuestionCard: React.FC<Props> = ({
  question,
  answer,
  hint,
  expanded,
  onToggle,
  children,
}) => {
  return (
    <Card variant="surface" padding="none" className="overflow-hidden">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={expanded}
        className="w-full p-4 flex items-center justify-between gap-3 text-left hover:bg-ak-sunken/50 transition-colors cursor-pointer"
      >
        <div className="min-w-0">
          <div className="ak-small font-medium text-ak-muted">{question}</div>
          <div className="ak-h2 font-bold text-ak-ink tabular-nums mt-0.5">{answer}</div>
          {hint && <div className="ak-tiny text-ak-muted mt-0.5 tabular-nums">{hint}</div>}
        </div>
        <span className="w-9 h-9 rounded-xl bg-ak-sunken flex items-center justify-center text-ak-ink-2 shrink-0">
          {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </span>
      </button>
      {expanded && children && (
        <div className="px-4 pb-4 pt-3 border-t border-ak-line space-y-4">{children}</div>
      )}
    </Card>
  );
};

export default QuestionCard;
