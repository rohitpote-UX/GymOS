import { useEffect } from 'react';
import type React from 'react';
import { useNavigate } from 'react-router-dom';
import type { MemberDetail } from '../types';

interface CollectSheetProps {
  member: MemberDetail;
  collectAmount: string;
  setCollectAmount: (v: string) => void;
  collectMethod: string;
  setCollectMethod: (v: string) => void;
  collectNotes: string;
  setCollectNotes: (v: string) => void;
  collectingPayment: boolean;
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
}

/**
 * Thin opener redirecting fee collection actions to the unified /counter flow.
 */
export default function CollectSheet({ member, onClose }: CollectSheetProps) {
  const navigate = useNavigate();

  useEffect(() => {
    onClose();
    navigate(`/counter?member_id=${member.id}&mode=due`);
  }, [member.id, navigate, onClose]);

  return null;
}
