import type { MemberDetail } from '../types';

interface FitnessTabProps {
  member: MemberDetail;
}

export default function FitnessTab({ member }: FitnessTabProps) {
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h4 className="font-bold text-slate-900 dark:text-white text-xs uppercase tracking-wider">
          Supplement & Store POS Orders
        </h4>
        <span className="text-xs text-emerald-600 dark:text-emerald-400 font-bold">
          {member.pos_orders?.length || 0} Orders
        </span>
      </div>

      <div className="space-y-2">
        {!member.pos_orders || member.pos_orders.length === 0 ? (
          <div className="text-center py-8 text-slate-500 dark:text-slate-400 text-xs bg-slate-50 dark:bg-ak-surface border border-slate-200 dark:border-slate-800 rounded-xl">
            No supplement or gear purchases recorded for this member.
          </div>
        ) : (
          member.pos_orders.map((ord) => (
            <div
              key={ord.id}
              className="p-3 bg-slate-50 dark:bg-ak-surface border border-slate-200 dark:border-slate-800 rounded-xl space-y-2 text-xs"
            >
              <div className="flex items-center justify-between">
                <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                  {ord.order_number}
                </span>
                <span className="text-slate-500 dark:text-slate-400 text-[10px]">{ord.order_date}</span>
              </div>

              <div className="space-y-1">
                {ord.items?.map((item) => (
                  <div key={item.id} className="flex justify-between text-slate-700 dark:text-slate-300 text-[11px]">
                    <span>
                      {item.quantity}x {item.product?.name}
                    </span>
                    <span className="font-medium text-slate-900 dark:text-white">₹{item.total_amount}</span>
                  </div>
                ))}
              </div>

              <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-[11px]">
                <span className="text-slate-500 dark:text-slate-400">
                  Total: <strong className="text-slate-900 dark:text-white">₹{ord.total_amount}</strong> (
                  {ord.payment_method.toUpperCase()})
                </span>
                <span
                  className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                    parseFloat(ord.balance_due as any) > 0
                      ? 'bg-amber-500/20 text-amber-700 dark:text-amber-300'
                      : 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                  }`}
                >
                  {parseFloat(ord.balance_due as any) > 0 ? `Due: ₹${ord.balance_due}` : 'Paid'}
                </span>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
