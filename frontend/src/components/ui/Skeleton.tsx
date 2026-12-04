export interface SkeletonProps {
  className?: string;
  rounded?: 'sm' | 'md' | 'lg' | 'full';
}

const RADIUS_MAP = {
  sm: 'rounded-lg',
  md: 'rounded-xl',
  lg: 'rounded-2xl',
  full: 'rounded-full',
};

export function Skeleton({ className = 'h-4 w-full', rounded = 'md' }: SkeletonProps) {
  return (
    <div
      aria-hidden="true"
      className={[
        'bg-ak-sunken animate-pulse motion-reduce:animate-none',
        RADIUS_MAP[rounded],
        className,
      ].join(' ')}
    />
  );
}

export function SkeletonRow({ className = '' }: { className?: string }) {
  return (
    <div aria-hidden="true" className={['flex items-center gap-3 px-4 py-3', className].join(' ')}>
      <Skeleton className="w-10 h-10 shrink-0" rounded="full" />
      <div className="flex-1 space-y-2">
        <Skeleton className="h-4 w-2/5" />
        <Skeleton className="h-3 w-3/5" />
      </div>
      <Skeleton className="h-6 w-16 shrink-0" rounded="full" />
    </div>
  );
}

export function SkeletonCard({ className = '' }: { className?: string }) {
  return (
    <div aria-hidden="true" className={['rounded-2xl bg-ak-surface border border-ak-line p-4 space-y-3', className].join(' ')}>
      <Skeleton className="h-4 w-1/3" />
      <Skeleton className="h-8 w-1/2" />
      <Skeleton className="h-3 w-3/4" />
    </div>
  );
}
