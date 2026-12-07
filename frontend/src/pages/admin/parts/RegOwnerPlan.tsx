import { CheckCircle2, Clock, Eye, EyeOff, RefreshCw } from 'lucide-react';
import { useAdmin } from '../AdminContext';

export default function RegOwnerPlan() {
  const {
    t,
    plans,
    regOwnerName,
    setRegOwnerName,
    regOwnerMobile,
    setRegOwnerMobile,
    regOwnerEmail,
    setRegOwnerEmail,
    regOwnerPassword,
    setRegOwnerPassword,
    regOwnerConfirmPassword,
    setRegOwnerConfirmPassword,
    showPassword,
    setShowPassword,
    regPlanId,
    setRegPlanId,
    regPaymentOption,
    setRegPaymentOption,
    regPaymentReference,
    setRegPaymentReference,
    regPaymentMethod,
    setRegPaymentMethod,
    regDurationMonths,
    setRegDurationMonths,
    generateRandomPassword,
  } = useAdmin();
  return (
    <>
      {/* --------------------------------------------------- */}
      {/* SECTION B: OWNER ACCOUNT                            */}
      {/* --------------------------------------------------- */}
      <div className="space-y-4 pt-4 border-t border-gym">
        <div className="flex items-center gap-2 pb-2 border-b border-gym">
          <div className="w-6 h-6 rounded-full bg-gym-red text-white text-xs font-extrabold flex items-center justify-center">B</div>
          <h4 className="text-xs font-bold text-gym-primary">Section B — Owner Account Credentials</h4>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-semibold text-gym-primary mb-1">Owner Full Name *</label>
            <input
              type="text"
              required
              placeholder="Vikram Rathore"
              value={regOwnerName}
              onChange={(e) => setRegOwnerName(e.target.value)}
              className="w-full px-3 py-2 bg-gym-main border border-gym rounded-xl text-xs text-gym-primary"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-gym-primary mb-1">Mobile Number *</label>
            <input
              type="text"
              required
              placeholder="9820011223"
              value={regOwnerMobile}
              onChange={(e) => setRegOwnerMobile(e.target.value)}
              className="w-full px-3 py-2 bg-gym-main border border-gym rounded-xl text-xs text-gym-primary tabular-nums"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-gym-primary mb-1">Login Email Address *</label>
            <input
              type="email"
              required
              placeholder="vikram@ironforge.in"
              value={regOwnerEmail}
              onChange={(e) => setRegOwnerEmail(e.target.value)}
              className="w-full px-3 py-2 bg-gym-main border border-gym rounded-xl text-xs text-gym-primary"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-semibold text-gym-primary">Initial Password *</label>
              <button
                type="button"
                onClick={generateRandomPassword}
                className="text-[11px] font-bold text-gym-red hover:underline flex items-center gap-1 cursor-pointer"
              >
                <RefreshCw className="w-3 h-3" />
                <span>Auto-Generate</span>
              </button>
            </div>

            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                required
                value={regOwnerPassword}
                onChange={(e) => setRegOwnerPassword(e.target.value)}
                className="w-full pr-9 pl-3 py-2 bg-gym-main border border-gym rounded-xl text-xs font-mono text-gym-primary"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-2.5 text-gym-muted hover:text-gym-primary cursor-pointer"
              >
                {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-gym-primary mb-1">Confirm Password *</label>
            <input
              type={showPassword ? 'text' : 'password'}
              required
              value={regOwnerConfirmPassword}
              onChange={(e) => setRegOwnerConfirmPassword(e.target.value)}
              className={`w-full px-3 py-2 bg-gym-main border rounded-xl text-xs font-mono text-gym-primary ${
                regOwnerConfirmPassword && regOwnerConfirmPassword !== regOwnerPassword ? 'border-rose-500' : 'border-gym'
              }`}
            />
          </div>
        </div>
      </div>

      {/* --------------------------------------------------- */}
      {/* SECTION C: SUBSCRIPTION                             */}
      {/* --------------------------------------------------- */}
      <div className="space-y-4 pt-4 border-t border-gym">
        <div className="flex items-center gap-2 pb-2 border-b border-gym">
          <div className="w-6 h-6 rounded-full bg-gym-red text-white text-xs font-extrabold flex items-center justify-center">C</div>
          <h4 className="text-xs font-bold text-gym-primary">Section C — Subscription & Licensing</h4>
        </div>

        {/* Plan Selection Cards */}
        <div>
          <label className="block text-xs font-semibold text-gym-primary mb-2">Select Subscription Plan *</label>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {plans.map((p) => {
              const isSelected = regPlanId === p.id;
              return (
                <div
                  key={p.id}
                  onClick={() => setRegPlanId(p.id)}
                  className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
                    isSelected ? 'bg-gym-red-subtle/80 border-gym-red shadow-xs' : 'bg-gym-main border-gym hover:border-gym-muted'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-bold text-xs text-gym-primary">{p.name}</span>
                    <span className="text-[10px] tabular-nums font-bold text-gym-red">
                      ₹{p.price}/{p.interval}
                    </span>
                  </div>
                  <p className="text-[11px] text-gym-muted">
                    {p.branch_limit} branch(es) • {p.member_limit} members
                  </p>
                </div>
              );
            })}
          </div>
        </div>

        {/* Payment Option Tabs: Pending vs Already Paid */}
        <div className="pt-2">
          <label className="block text-xs font-semibold text-gym-primary mb-2">Registration & Activation Mode *</label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setRegPaymentOption('paid')}
              className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
                regPaymentOption === 'paid'
                  ? 'bg-emerald-500/10 border-emerald-500 shadow-xs'
                  : 'bg-gym-main border-gym hover:border-gym-muted'
              }`}
            >
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                <span className="text-xs font-bold text-gym-primary">Option 2: Payment Already Done</span>
              </div>
              <p className="text-[11px] text-gym-muted mt-1">
                Record transaction reference & activate gym tenant immediately with active license.
              </p>
            </button>

            <button
              type="button"
              onClick={() => setRegPaymentOption('pending')}
              className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
                regPaymentOption === 'pending'
                  ? 'bg-purple-500/10 border-purple-500 shadow-xs'
                  : 'bg-gym-main border-gym hover:border-gym-muted'
              }`}
            >
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-purple-400" />
                <span className="text-xs font-bold text-gym-primary">Option 1: Payment Pending</span>
              </div>
              <p className="text-[11px] text-gym-muted mt-1">
                Create gym in Pending status. Access restricted according to subscription policy.
              </p>
            </button>
          </div>
        </div>

        {/* Paid Details Fields */}
        {regPaymentOption === 'paid' && (
          <div className="p-3.5 rounded-xl bg-gym-main border border-gym grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-gym-primary mb-1">Payment Reference / UTR *</label>
              <input
                type="text"
                placeholder="UPI-2938479238"
                value={regPaymentReference}
                onChange={(e) => setRegPaymentReference(e.target.value)}
                className="w-full px-3 py-2 bg-gym-card border border-gym rounded-lg text-xs font-mono text-gym-primary"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gym-primary mb-1">Payment Method</label>
              <select
                value={regPaymentMethod}
                onChange={(e) => setRegPaymentMethod(e.target.value as any)}
                className="w-full px-3 py-2 bg-gym-card border border-gym rounded-lg text-xs text-gym-primary"
              >
                <option value="upi">UPI / QR Code</option>
                <option value="bank_transfer">Bank Transfer (NEFT/IMPS)</option>
                <option value="cash">Cash Received</option>
                <option value="razorpay">Razorpay Gateway</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-gym-primary mb-1">Subscription Duration</label>
              <select
                value={regDurationMonths}
                onChange={(e) => setRegDurationMonths(Number(e.target.value))}
                className="w-full px-3 py-2 bg-gym-card border border-gym rounded-lg text-xs text-gym-primary"
              >
                <option value={1}>1 Month</option>
                <option value={3}>3 Months (Quarterly)</option>
                <option value={6}>6 Months (Half-Yearly)</option>
                <option value={12}>12 Months (Annual)</option>
              </select>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
