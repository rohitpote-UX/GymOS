import { useEffect } from 'react';
import type React from 'react';
import { useNavigate } from 'react-router-dom';
import type { MemberDetail, MembershipPlan } from '../types';

interface RenewSheetProps {
  member: MemberDetail;
  plans: MembershipPlan[];
  renewPlanId: string;
  setRenewPlanId: (id: string) => void;
  renewPaidAmount: string;
  setRenewPaidAmount: (v: string) => void;
  renewDiscountAmount: string;
  setRenewDiscountAmount: (v: string) => void;
  renewDiscountReason: string;
  setRenewDiscountReason: (v: string) => void;
  renewPaymentDueDate: string;
  setRenewPaymentDueDate: (v: string) => void;
  renewPaymentMethod: string;
  setRenewPaymentMethod: (v: string) => void;
  dupSalePrompt: { message: string; existingId?: number } | null;
  saving: boolean;
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
  onForceSell: () => void;
}

/**
 * Thin opener redirecting renewal actions to the unified /counter flow.
 */
export default function RenewSheet({ member, renewPlanId, onClose }: RenewSheetProps) {
  const navigate = useNavigate();

  useEffect(() => {
    const params = new URLSearchParams({
      member_id: String(member.id),
      mode: 'renew',
    });
    if (renewPlanId) params.set('plan_id', renewPlanId);
    onClose();
    navigate(`/counter?${params.toString()}`);
  }, [member.id, renewPlanId, navigate, onClose]);

  return null;
}
