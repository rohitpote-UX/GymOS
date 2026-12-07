import { CreditCard } from 'lucide-react';
import { useAdmin } from '../AdminContext';

export default function PaymentsTab() {
  const { metrics, paymentsList } = useAdmin();
  return (
    <>
      <div className="bg-gym-card border border-gym rounded-2xl overflow-hidden shadow-xs space-y-4 p-5">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pb-3 border-b border-gym">
          <div>
            <h3 className="text-base font-bold text-gym-primary flex items-center gap-2">
              <CreditCard className="w-5 h-5 text-emerald-500" />
              <span>Platform SaaS Subscription Ledger</span>
            </h3>
            <p className="text-xs text-gym-secondary">Complete audit history of Razorpay, manual bank transfers and platform renewals.</p>
          </div>

          <div className="text-right">
            <span className="text-xs text-gym-muted block">Total Platform Revenue</span>
            <span className="text-xl font-extrabold text-emerald-500">₹{Number(metrics?.saas_revenue || 0).toLocaleString('en-IN')}</span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-gym-main border-b border-gym text-gym-muted text-[10px]">
              <tr>
                <th className="py-3 px-4">Receipt / Order Ref</th>
                <th className="py-3 px-4">Gym Tenant</th>
                <th className="py-3 px-4">SaaS Plan</th>
                <th className="py-3 px-4">Amount</th>
                <th className="py-3 px-4">Payment Method</th>
                <th className="py-3 px-4">Subscription Period</th>
                <th className="py-3 px-4 text-right">Timestamp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gym text-gym-primary">
              {paymentsList.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-gym-muted">
                    No subscription payments found in ledger.
                  </td>
                </tr>
              ) : (
                paymentsList.map((p) => (
                  <tr key={p.id} className="hover:bg-gym-main/60 transition-colors">
                    <td className="py-3.5 px-4 font-mono font-bold text-gym-red">{p.payload?.reference || `PAY-${p.id}`}</td>
                    <td className="py-3.5 px-4 font-semibold text-gym-primary">{p.gym?.name || 'Platform Tenant'}</td>
                    <td className="py-3.5 px-4 text-gym-secondary font-medium">{p.plan?.name || 'Pro Plan'}</td>
                    <td className="py-3.5 px-4 font-extrabold text-emerald-500">₹{Number(p.amount).toLocaleString('en-IN')}</td>
                    <td className="py-3.5 px-4 text-gym-secondary text-[11px]">{p.payment_method || 'bank_transfer'}</td>
                    <td className="py-3.5 px-4 text-gym-muted text-[11px] tabular-nums">
                      {p.period_start ? new Date(p.period_start).toLocaleDateString() : '—'} →{' '}
                      {p.period_end ? new Date(p.period_end).toLocaleDateString() : '—'}
                    </td>
                    <td className="py-3.5 px-4 text-right tabular-nums text-gym-muted text-[11px]">
                      {new Date(p.created_at).toLocaleString()}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
