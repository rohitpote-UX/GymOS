import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { CheckCircle2, Plus, Users } from 'lucide-react';
import { openWhatsApp, WhatsAppTemplates } from '../../lib/whatsapp';
import { useAddMember, useMembers } from './hooks/useMembers';
import { useMemberDetail } from './hooks/useMemberDetail';
import FilterChips from './FilterChips';
import MemberList from './MemberList';
import MemberProfile from './MemberProfile';
import FreezeSheet from './dialogs/FreezeSheet';
import ExtendSheet from './dialogs/ExtendSheet';
import CancelSheet from './dialogs/CancelSheet';
import RenewSheet from './dialogs/RenewSheet';
import AddMemberSheet from './dialogs/AddMemberSheet';
import PhonePickerSheet from './dialogs/PhonePickerSheet';
import CollectSheet from './dialogs/CollectSheet';
import type { Member } from './types';

export default function MembersPage() {
  const { t } = useTranslation();
  const membersState = useMembers();
  const detail = useMemberDetail({
    plans: membersState.plans,
    fetchMembers: membersState.fetchMembers,
    showSuccess: membersState.showSuccess,
  });
  const addForm = useAddMember({
    activeBranchId: membersState.activeBranchId,
    fetchMembers: membersState.fetchMembers,
    showSuccess: membersState.showSuccess,
  });

  useEffect(() => {
    if (membersState.searchParams.get('action') === 'new') {
      addForm.setModalOpen(true);
    }
  }, [membersState.searchParams]);

  const sendWelcome = (m: Member) => {
    const text = WhatsAppTemplates.welcomeMember({
      gymName: membersState.user?.gym?.name || 'Our Gym',
      memberName: `${m.first_name} ${m.last_name || ''}`.trim(),
      memberCode: m.member_code,
      branchName: m.primary_branch?.name || membersState.activeBranch?.name || 'Main Branch',
    });
    openWhatsApp(m.phone, text);
  };

  return (
    <div className="w-full min-w-0 p-3 sm:p-6 md:p-8 max-w-7xl mx-auto space-y-5 sm:space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 pb-2 border-b border-slate-200 dark:border-slate-800">
        <div className="min-w-0">
          <h2 className="text-lg sm:text-xl md:text-2xl font-black text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
            <Users className="w-5 h-5 sm:w-6 sm:h-6 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span className="truncate">{t('members.title', 'Gym Members Directory')}</span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {t('members.subtitle', 'Profiles, assigned trainers, outstanding dues, subscription freezing/extension & ledger audit')}
          </p>
        </div>

        <button
          onClick={() => {
            addForm.resetForm();
            addForm.setModalOpen(true);
          }}
          className="px-4 py-2 rounded-xl bg-ak-red-solid hover:bg-ak-red-hover dark:bg-ak-red-solid dark:hover:bg-ak-red-hover text-white text-xs font-bold flex items-center gap-1.5 transition-colors shadow-lg shadow-red-600/30 cursor-pointer self-start sm:self-auto shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>{t('members.add_member', 'Register Member')}</span>
        </button>
      </div>

      {membersState.success && (
        <div className="bg-emerald-500/10 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 px-4 py-3 rounded-xl text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{membersState.success}</span>
        </div>
      )}

      <FilterChips
        search={membersState.search}
        setSearch={membersState.setSearch}
        statusFilter={membersState.statusFilter}
        setStatusFilter={membersState.setStatusFilter}
        hasDueFilter={membersState.hasDueFilter}
        setHasDueFilter={membersState.setHasDueFilter}
        onSearchSubmit={membersState.handleSearchSubmit}
      />

      <MemberList
        members={membersState.members}
        onSelectMember={detail.openMemberDetail}
        onSendWelcome={sendWelcome}
        onOpenAddModal={() => {
          addForm.resetForm();
          addForm.setModalOpen(true);
        }}
      />

      {detail.selectedMember && (
        <MemberProfile
          member={detail.selectedMember}
          drawerTab={detail.drawerTab}
          setDrawerTab={detail.setDrawerTab}
          onClose={() => detail.setSelectedMember(null)}
          onOpenRenew={detail.openRenewModal}
          onOpenCollect={() => {
            detail.setCollectAmount(String(detail.selectedMember!.outstanding_balance || ''));
            detail.setCollectModalOpen(true);
          }}
          onOpenFreeze={() => detail.setFreezeModalOpen(true)}
          onUnfreeze={detail.handleUnfreezeMembership}
          onOpenExtend={() => detail.setExtendModalOpen(true)}
          onOpenCancel={() => detail.setCancelModalOpen(true)}
        />
      )}

      {detail.freezeModalOpen && detail.selectedMember && (
        <FreezeSheet
          member={detail.selectedMember}
          freezeDays={detail.freezeDays}
          setFreezeDays={detail.setFreezeDays}
          freezeReason={detail.freezeReason}
          setFreezeReason={detail.setFreezeReason}
          saving={detail.saving}
          onClose={() => detail.setFreezeModalOpen(false)}
          onConfirm={detail.handleFreezeMembership}
        />
      )}

      {detail.extendModalOpen && detail.selectedMember && (
        <ExtendSheet
          member={detail.selectedMember}
          extendDays={detail.extendDays}
          setExtendDays={detail.setExtendDays}
          extendReason={detail.extendReason}
          setExtendReason={detail.setExtendReason}
          saving={detail.saving}
          onClose={() => detail.setExtendModalOpen(false)}
          onConfirm={detail.handleExtendMembership}
        />
      )}

      {detail.cancelModalOpen && detail.selectedMember && (
        <CancelSheet
          member={detail.selectedMember}
          cancelReason={detail.cancelReason}
          setCancelReason={detail.setCancelReason}
          refundAmount={detail.refundAmount}
          setRefundAmount={detail.setRefundAmount}
          refundMode={detail.refundMode}
          setRefundMode={detail.setRefundMode}
          saving={detail.saving}
          onClose={() => detail.setCancelModalOpen(false)}
          onConfirm={detail.handleCancelMembership}
        />
      )}

      {detail.renewModalOpen && detail.selectedMember && (
        <RenewSheet
          member={detail.selectedMember}
          plans={membersState.plans}
          renewPlanId={detail.renewPlanId}
          setRenewPlanId={detail.setRenewPlanId}
          renewPaidAmount={detail.renewPaidAmount}
          setRenewPaidAmount={detail.setRenewPaidAmount}
          renewDiscountAmount={detail.renewDiscountAmount}
          setRenewDiscountAmount={detail.setRenewDiscountAmount}
          renewDiscountReason={detail.renewDiscountReason}
          setRenewDiscountReason={detail.setRenewDiscountReason}
          renewPaymentDueDate={detail.renewPaymentDueDate}
          setRenewPaymentDueDate={detail.setRenewPaymentDueDate}
          renewPaymentMethod={detail.renewPaymentMethod}
          setRenewPaymentMethod={detail.setRenewPaymentMethod}
          saving={detail.saving}
          onClose={() => detail.setRenewModalOpen(false)}
          onSubmit={detail.handleRenewMembership}
        />
      )}

      {addForm.modalOpen && (
        <AddMemberSheet
          form={addForm}
          plans={membersState.plans}
          trainers={membersState.trainers}
          onOpenDuplicate={(memberId) => {
            addForm.setModalOpen(false);
            detail.openMemberDetail(memberId);
          }}
        />
      )}

      {addForm.multiPhoneModal && (
        <PhonePickerSheet
          modal={addForm.multiPhoneModal}
          onClose={() => addForm.setMultiPhoneModal(null)}
          onSelectNumber={(name, num) => {
            addForm.applyContactDetails(name, num);
            addForm.setMultiPhoneModal(null);
          }}
        />
      )}

      {detail.collectModalOpen && detail.selectedMember && (
        <CollectSheet
          member={detail.selectedMember}
          collectAmount={detail.collectAmount}
          setCollectAmount={detail.setCollectAmount}
          collectMethod={detail.collectMethod}
          setCollectMethod={detail.setCollectMethod}
          collectNotes={detail.collectNotes}
          setCollectNotes={detail.setCollectNotes}
          collectingPayment={detail.collectingPayment}
          onClose={() => detail.setCollectModalOpen(false)}
          onSubmit={detail.handleCollectMemberPayment}
        />
      )}
    </div>
  );
}
