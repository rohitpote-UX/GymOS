import { useTranslation } from 'react-i18next';
import { AlertCircle, AlertTriangle, BookUser, ExternalLink, Sparkles, Users, X } from 'lucide-react';
import type { UseAddMemberReturn } from '../hooks/useMembers';
import type { MembershipPlan } from '../types';

interface AddMemberSheetProps {
  form: UseAddMemberReturn;
  plans: MembershipPlan[];
  trainers: any[];
  onOpenDuplicate: (memberId: number) => void;
}

export default function AddMemberSheet({ form, plans, trainers, onOpenDuplicate }: AddMemberSheetProps) {
  const { t } = useTranslation();

  const selectedPlan = form.planId ? plans.find((x) => x.id === parseInt(form.planId, 10)) : undefined;
  const basePrice = selectedPlan ? Number(selectedPlan.price) : 0;
  const disc = parseFloat(form.discountAmount || '0') || 0;
  const finalPrice = Math.max(0, basePrice - disc);
  const paid = parseFloat(form.paidAmount || '0') || 0;
  const pendingDue = Math.max(0, finalPrice - paid);

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 dark:bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white dark:bg-ak-surface border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-lg p-6 space-y-4 shadow-2xl">
        <div className="flex justify-between items-center pb-3 border-b border-slate-200 dark:border-slate-800">
          <h3 className="font-bold text-slate-900 dark:text-white text-base flex items-center gap-2">
            <Users className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
            <span>{t('members.add_member', 'Register New Member')}</span>
          </h3>
          <button onClick={() => form.setModalOpen(false)} className="text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        {form.error && (
          <div className="p-3 bg-rose-500/10 border border-rose-500/30 rounded-xl text-xs text-rose-700 dark:text-rose-300">{form.error}</div>
        )}

        {form.contactPickerNotice && (
          <div className="p-3 bg-amber-500/10 border border-amber-500/30 rounded-xl text-xs text-amber-700 dark:text-amber-300 flex items-start justify-between gap-2">
            <div className="flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              <span>{form.contactPickerNotice}</span>
            </div>
            <button type="button" onClick={() => form.setContactPickerNotice(null)} className="text-amber-600 dark:text-amber-400 hover:text-slate-900 dark:hover:text-white cursor-pointer">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {form.duplicateMember && (
          <div className="p-3.5 bg-rose-50 dark:bg-rose-950/40 border border-rose-500/40 rounded-xl text-xs text-rose-800 dark:text-rose-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
              <div>
                <span className="font-bold text-slate-900 dark:text-white block">
                  {t('members.duplicate_member_warning', {
                    name: `${form.duplicateMember.first_name} ${form.duplicateMember.last_name || ''}`.trim(),
                    code: form.duplicateMember.member_code,
                    defaultValue: `A member with this mobile number already exists: ${form.duplicateMember.first_name} ${form.duplicateMember.last_name || ''} (${form.duplicateMember.member_code})`,
                  })}
                </span>
                <span className="text-[11px] text-rose-700 dark:text-rose-300">
                  Avoid creating duplicate profiles for the same member.
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onOpenDuplicate(form.duplicateMember!.id)}
              className="px-3 py-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500 text-rose-800 dark:text-rose-200 hover:text-white font-bold text-xs transition cursor-pointer flex items-center gap-1.5 self-start sm:self-auto shrink-0"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>{t('members.view_existing_member', 'View Member Profile')}</span>
            </button>
          </div>
        )}

        {form.matchedLead && (
          <div className="p-3 bg-emerald-500/10 border border-emerald-500/30 rounded-xl text-xs text-emerald-700 dark:text-emerald-300 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>
                {t('members.lead_matched', {
                  name: form.matchedLead.name,
                  defaultValue: `Found matching enquiry lead: ${form.matchedLead.name}. Lead information applied!`,
                })}
              </span>
            </div>
            <span className="px-2 py-0.5 rounded text-[10px] bg-emerald-500/20 text-emerald-800 dark:text-emerald-200 font-semibold uppercase">
              Lead Match
            </span>
          </div>
        )}

        <form onSubmit={form.handleCreateMember} className="space-y-3.5 text-xs">
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-slate-700 dark:text-slate-300 font-medium">
                {t('auth.phone', 'Mobile Number')} *
              </label>
              <button
                type="button"
                onClick={form.handleChooseContact}
                className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-700 dark:text-emerald-300 hover:text-emerald-200 border border-emerald-500/30 text-[11px] font-bold transition active:scale-95 cursor-pointer"
                title={t('members.choose_contact_desc', 'Pick directly from mobile phonebook')}
              >
                <BookUser className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>{t('members.choose_contact', 'Choose Contact')}</span>
              </button>
            </div>
            <div className="relative">
              <input
                type="tel"
                required
                value={form.phone}
                onChange={(e) => {
                  form.setPhone(e.target.value);
                  form.setDuplicateMember(null);
                  form.setMatchedLead(null);
                }}
                onBlur={form.handlePhoneBlur}
                placeholder="98200XXXXX (10 digits)"
                className="w-full bg-slate-50 dark:bg-ak-surface border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white font-mono focus:outline-none focus:border-emerald-500"
              />
            </div>
            <div className="sm:hidden mt-2">
              <button
                type="button"
                onClick={form.handleChooseContact}
                className="w-full inline-flex items-center justify-center gap-2 py-2 px-3 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 active:bg-slate-600 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 text-xs font-bold transition shadow-sm cursor-pointer"
              >
                <BookUser className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <span>{t('members.choose_contact', 'Choose from Contacts')}</span>
              </button>
            </div>
            <span className="text-[10px] text-slate-500 dark:text-slate-400 mt-1 block">
              Tip: Choose from phonebook or enter number (auto-detects leads)
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-700 dark:text-slate-300 font-medium mb-1">{t('members.first_name', 'First Name')} *</label>
              <input type="text" required value={form.firstName} onChange={(e) => form.setFirstName(e.target.value)} placeholder="e.g. Aarav" className="w-full bg-slate-50 dark:bg-ak-surface border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500" />
            </div>
            <div>
              <label className="block text-slate-700 dark:text-slate-300 font-medium mb-1">{t('members.last_name', 'Last Name')}</label>
              <input type="text" value={form.lastName} onChange={(e) => form.setLastName(e.target.value)} placeholder="e.g. Sharma" className="w-full bg-slate-50 dark:bg-ak-surface border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500" />
            </div>
          </div>

          <div>
            <label className="block text-slate-700 dark:text-slate-300 font-medium mb-1">{t('memberships.plan_name', 'Membership Plan')} (Optional)</label>
            <select
              value={form.planId}
              onChange={(e) => {
                const id = e.target.value;
                form.setPlanId(id);
                const p = plans.find((x) => x.id === parseInt(id, 10));
                if (p) form.setPaidAmount(p.price.toString());
              }}
              className="w-full bg-slate-50 dark:bg-ak-surface border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
            >
              <option value="">No Plan (Add Plan Later)</option>
              {plans.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} — ₹{Number(p.price).toLocaleString('en-IN')} ({p.duration_days} {t('common.days', 'Days')})
                </option>
              ))}
            </select>
          </div>

          {form.planId && (
            <div className="p-3 bg-white dark:bg-slate-900/60 shadow-xs dark:shadow-none border border-slate-200 dark:border-slate-800 rounded-xl space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 dark:text-slate-300 font-medium mb-1">{t('payments.amount_to_collect', 'Paid Amount (₹)')}</label>
                  <input type="number" min="0" step="0.01" value={form.paidAmount} onChange={(e) => form.setPaidAmount(e.target.value)} className="w-full bg-slate-50 dark:bg-ak-surface border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white font-mono focus:outline-none focus:border-emerald-500" />
                </div>
                <div>
                  <label className="block text-slate-700 dark:text-slate-300 font-medium mb-1">{t('payments.discount', 'Discount (₹)')}</label>
                  <input type="number" min="0" step="0.01" value={form.discountAmount} onChange={(e) => form.setDiscountAmount(e.target.value)} className="w-full bg-slate-50 dark:bg-ak-surface border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white font-mono focus:outline-none focus:border-emerald-500" />
                </div>
              </div>

              <div className="p-3 bg-white/95 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-xl space-y-1.5 text-xs">
                <div className="flex justify-between text-slate-500 dark:text-slate-400">
                  <span>Base Plan Fee:</span>
                  <span className="font-mono text-slate-900 dark:text-white">₹{basePrice.toLocaleString('en-IN')}</span>
                </div>
                {disc > 0 && (
                  <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
                    <span>Discount:</span>
                    <span className="font-mono font-bold">-₹{disc.toLocaleString('en-IN')}</span>
                  </div>
                )}
                <div className="flex justify-between font-bold text-slate-800 dark:text-slate-200 pt-1 border-t border-slate-200 dark:border-slate-800">
                  <span>Final Net Payable:</span>
                  <span className="font-mono text-slate-900 dark:text-white">₹{finalPrice.toLocaleString('en-IN')}</span>
                </div>
                <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
                  <span>Collected Today:</span>
                  <span className="font-mono font-bold">₹{paid.toLocaleString('en-IN')}</span>
                </div>
                <div className={`flex justify-between font-bold p-2 rounded-lg ${pendingDue > 0 ? 'bg-red-500/15 text-red-600 dark:text-red-400 border border-red-500/30' : 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'}`}>
                  <span>{pendingDue > 0 ? 'Pending Balance (बाकी रक्कम):' : 'Status:'}</span>
                  <span className="font-mono text-sm">{pendingDue > 0 ? `₹${pendingDue.toLocaleString('en-IN')}` : 'PAID IN FULL'}</span>
                </div>
              </div>

              {disc > 0 && (
                <div>
                  <label className="block text-slate-700 dark:text-slate-300 font-medium mb-1">Discount Reason (सूट देण्याचे कारण)</label>
                  <input
                    type="text"
                    placeholder="e.g. Student concession / Festival offer"
                    value={form.discountReason}
                    onChange={(e) => form.setDiscountReason(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-ak-surface border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>
              )}

              {pendingDue > 0 && (
                <div>
                  <label className="block text-slate-700 dark:text-slate-300 font-medium mb-1">Payment Due Date (बाकी देय तारीख) *</label>
                  <input
                    type="date"
                    required
                    value={form.paymentDueDate}
                    onChange={(e) => form.setPaymentDueDate(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-ak-surface border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-red-500"
                  />
                </div>
              )}

              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-medium mb-1">{t('common.payment_mode', 'Payment Method')}</label>
                <select
                  value={form.paymentMethod}
                  onChange={(e) => form.setPaymentMethod(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-ak-surface border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
                >
                  <option value="cash">Cash (रोख)</option>
                  <option value="upi">UPI (GPay / PhonePe / Paytm)</option>
                  <option value="card">Card / POS</option>
                  <option value="bank_transfer">Net Banking / NEFT</option>
                </select>
              </div>
            </div>
          )}

          <div className="pt-2 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => form.setShowMoreOptions(!form.showMoreOptions)}
              className="text-xs text-slate-500 dark:text-slate-400 hover:text-emerald-400 flex items-center justify-between w-full py-1 cursor-pointer font-semibold"
            >
              <span>{form.showMoreOptions ? '− Less Options' : '+ More Options (Email, Gender, Trainer)'}</span>
            </button>
            {form.showMoreOptions && (
              <div className="space-y-3 mt-3 animate-in fade-in duration-150">
                <div>
                  <label className="block text-slate-500 dark:text-slate-400 mb-1">{t('common.email', 'Email Address')}</label>
                  <input
                    type="email"
                    value={form.email}
                    onChange={(e) => form.setEmail(e.target.value)}
                    placeholder="aarav@gmail.com"
                    className="w-full bg-slate-50 dark:bg-ak-surface border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-500 dark:text-slate-400 mb-1">{t('members.gender', 'Gender')}</label>
                    <select
                      value={form.gender}
                      onChange={(e) => form.setGender(e.target.value)}
                      className="w-full bg-slate-50 dark:bg-ak-surface border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
                    >
                      <option value="male">Male</option>
                      <option value="female">Female</option>
                      <option value="other">Other</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-slate-500 dark:text-slate-400 mb-1">{t('members.assigned_trainer', 'Assign Trainer')}</label>
                    <select
                      value={form.assignedTrainerId}
                      onChange={(e) => form.setAssignedTrainerId(e.target.value)}
                      className="w-full bg-slate-50 dark:bg-ak-surface border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
                    >
                      <option value="">None (General)</option>
                      {trainers.map((tr) => (
                        <option key={tr.id} value={tr.id}>{tr.name}</option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
            <button type="button" onClick={() => form.setModalOpen(false)} className="px-4 py-2 rounded-xl text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer">
              {t('common.close', 'Cancel')}
            </button>
            <button type="submit" disabled={form.saving} className="px-5 py-2 rounded-xl bg-ak-red-solid hover:bg-ak-red-hover dark:bg-ak-red-solid dark:hover:bg-ak-red-hover text-white font-bold cursor-pointer shadow-lg shadow-red-600/30">
              {form.saving ? t('common.saving', 'Saving...') : t('members.add_member', 'Save Member')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
