import { useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Plus, Upload, Users } from 'lucide-react';
import { Button, Card, PageHeader } from '../../components/ui';
import { openWhatsApp, WhatsAppTemplates } from '../../lib/whatsapp';
import FilterChips from './FilterChips';
import MemberList from './MemberList';
import MemberProfile from './MemberProfile';
import AddMemberSheet from './dialogs/AddMemberSheet';
import CancelSheet from './dialogs/CancelSheet';
import CollectSheet from './dialogs/CollectSheet';
import ExtendSheet from './dialogs/ExtendSheet';
import FreezeSheet from './dialogs/FreezeSheet';
import PhonePickerSheet from './dialogs/PhonePickerSheet';
import RenewSheet from './dialogs/RenewSheet';
import { useMemberDetail } from './hooks/useMemberDetail';
import { useAddMember, useMembers } from './hooks/useMembers';
import { hasMemberPermission } from './memberStatus';
import type { MemberDetail, MemberListItem } from './types';

export default function MembersPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const membersState = useMembers();
  const detail = useMemberDetail({
    plans: membersState.plans,
    onMemberMutated: membersState.patchMemberInList,
  });
  const addForm = useAddMember({
    activeBranchId: membersState.activeBranchId,
    onMemberCreated: async () => {
      await Promise.all([membersState.refreshList(), membersState.refreshCounts()]);
    },
  });

  const canManage = hasMemberPermission(membersState.user, 'members.manage');
  // Import is owner/manager only on the server (MemberImportController), not everyone with members.manage.
  const canImport = ['gym_owner', 'super_admin', 'branch_manager'].includes(membersState.user?.role ?? '');
  const canRecordPayments = hasMemberPermission(membersState.user, 'payments.record');
  const canFreeze = hasMemberPermission(membersState.user, 'members.freeze');

  useEffect(() => {
    if (searchParams.get('action') === 'new' && !detail.isRouteMode) {
      addForm.openAddSheet();
      setSearchParams((prev) => {
        const next = new URLSearchParams(prev);
        next.delete('action');
        return next;
      }, { replace: true });
    }
  }, [addForm, detail.isRouteMode, searchParams, setSearchParams]);

  const sendWhatsApp = (m: MemberListItem | MemberDetail) => {
    const memberName = 'name' in m ? m.name : `${m.first_name} ${m.last_name || ''}`.trim();
    const branchName = 'branch_name' in m
      ? m.branch_name || membersState.activeBranch?.name || 'Main Branch'
      : (m as MemberDetail).primary_branch?.name || membersState.activeBranch?.name || 'Main Branch';

    const text = WhatsAppTemplates.welcomeMember({
      gymName: membersState.user?.gym?.name || 'Our Gym',
      memberName,
      memberCode: m.member_code,
      branchName,
    });
    openWhatsApp(m.phone, text);
  };

  const renderDialogs = () => (
    <>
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
          dupSalePrompt={detail.dupSalePrompt}
          saving={detail.saving}
          onClose={() => detail.setRenewModalOpen(false)}
          onSubmit={detail.handleRenewMembership}
          onForceSell={() => void detail.submitRenew(true)}
        />
      )}

      {addForm.modalOpen && (
        <AddMemberSheet
          form={addForm}
          plans={membersState.plans}
          trainers={membersState.trainers}
          onOpenDuplicate={(memberId) => {
            addForm.setModalOpen(false);
            detail.openMemberProfile(memberId);
          }}
        />
      )}

      {addForm.multiPhoneModal && (
        <PhonePickerSheet
          modal={addForm.multiPhoneModal}
          onClose={() => addForm.setMultiPhoneModal(null)}
          onSelectNumber={(name, num) => {
            void addForm.applyContactDetails(name, num);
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
    </>
  );

  if (detail.isRouteMode) {
    return (
      <div className="w-full min-w-0 max-w-3xl mx-auto px-4 py-4 sm:py-6">
        <MemberProfile
          member={detail.selectedMember}
          loading={detail.profileLoading}
          isRouteMode
          activeTab={detail.activeTab}
          setActiveTab={detail.setActiveTab}
          photoUploading={detail.photoUploading}
          canManage={canManage}
          canRecordPayments={canRecordPayments}
          canFreeze={canFreeze}
          onClose={detail.closeMemberProfile}
          onOpenRenew={() => detail.openRenewModal()}
          onOpenCollect={() => {
            detail.setCollectAmount(String(detail.selectedMember?.due_breakdown?.total ?? detail.selectedMember?.outstanding_balance ?? ''));
            detail.setCollectModalOpen(true);
          }}
          onOpenFreeze={() => detail.setFreezeModalOpen(true)}
          onUnfreeze={detail.handleUnfreezeMembership}
          onOpenExtend={() => detail.setExtendModalOpen(true)}
          onOpenCancel={() => detail.setCancelModalOpen(true)}
          onUploadPhoto={detail.handleUploadPhoto}
          onSendWhatsApp={sendWhatsApp}
        />
        {renderDialogs()}
      </div>
    );
  }

  return (
    <div className="w-full min-w-0 max-w-7xl mx-auto px-4 sm:px-6 py-4 sm:py-6 space-y-5">
      <PageHeader
        title={t('members.page_title')}
        subtitle={membersState.activeBranch?.name}
        action={
          canManage ? (
            <div className="flex gap-2">
              {canImport && (
                <Button variant="secondary" size="lg" icon={<Upload className="w-4 h-4" />} onClick={() => navigate('/members/import')}>
                  {t('imp.short', 'Import')}
                </Button>
              )}
              <Button
                variant="primary"
                size="lg"
                icon={<Plus className="w-4 h-4" />}
                onClick={addForm.openAddSheet}
              >
                {t('members.add_btn')}
              </Button>
            </div>
          ) : undefined
        }
      />

      <FilterChips
        search={membersState.search}
        setSearch={membersState.setSearch}
        filter={membersState.filter}
        setFilter={membersState.setFilter}
        counts={membersState.counts}
        countsReady={membersState.countsReady}
        loading={membersState.loading}
        onSearchSubmit={membersState.handleSearchSubmit}
      />

      <div className="lg:grid lg:grid-cols-12 lg:gap-6 lg:items-start">
        <div className={detail.activeMemberId ? 'lg:col-span-7' : 'lg:col-span-12'}>
          <MemberList
            members={membersState.members}
            loading={membersState.loading}
            loadingMore={membersState.loadingMore}
            hasMore={membersState.hasMore}
            filter={membersState.filter}
            search={membersState.search}
            selectedMemberId={detail.activeMemberId}
            canManage={canManage}
            onSelectMember={detail.openMemberProfile}
            onSendWhatsApp={sendWhatsApp}
            onOpenAddModal={addForm.openAddSheet}
            onClearFilters={membersState.clearFilters}
            onLoadMore={membersState.loadMore}
          />
        </div>

        {detail.activeMemberId && (
          <div className="hidden lg:block lg:col-span-5 lg:sticky lg:top-4">
            <MemberProfile
              member={detail.selectedMember}
              loading={detail.profileLoading}
              isRouteMode={false}
              activeTab={detail.activeTab}
              setActiveTab={detail.setActiveTab}
              photoUploading={detail.photoUploading}
              canManage={canManage}
              canRecordPayments={canRecordPayments}
              canFreeze={canFreeze}
              onClose={detail.closeMemberProfile}
              onOpenRenew={() => detail.openRenewModal()}
              onOpenCollect={() => {
                detail.setCollectAmount(String(detail.selectedMember?.due_breakdown?.total ?? detail.selectedMember?.outstanding_balance ?? ''));
                detail.setCollectModalOpen(true);
              }}
              onOpenFreeze={() => detail.setFreezeModalOpen(true)}
              onUnfreeze={detail.handleUnfreezeMembership}
              onOpenExtend={() => detail.setExtendModalOpen(true)}
              onOpenCancel={() => detail.setCancelModalOpen(true)}
              onUploadPhoto={detail.handleUploadPhoto}
              onSendWhatsApp={sendWhatsApp}
            />
          </div>
        )}
      </div>

      {!detail.activeMemberId && membersState.members.length > 0 && (
        <div className="hidden lg:block">
          <Card variant="sunken" padding="sm" className="flex items-center gap-2.5 text-ak-muted ak-small">
            <Users className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{t('members.select_member_hint')}</span>
          </Card>
        </div>
      )}

      {renderDialogs()}
    </div>
  );
}
