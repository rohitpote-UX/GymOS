import { createContext, useContext } from 'react';
import { useAdminCore } from './useAdminCore';
import { useRegisterForm } from './useRegisterForm';
import { useAdminData } from './useAdminData';
import { useGymActions } from './useGymActions';
import { useFormActions } from './useFormActions';
import type { AdminTabType } from './adminTypes';

/** All super-admin state and actions, built from small hooks in a fixed order. */
export function useAdminState(initialTab: AdminTabType = 'dashboard') {
  const s1 = useAdminCore(initialTab);
  const s2 = { ...s1, ...useRegisterForm(s1) };
  const s3 = { ...s2, ...useAdminData(s2) };
  const s4 = { ...s3, ...useGymActions(s3) };
  const s5 = { ...s4, ...useFormActions(s4) };
  return s5;
}

export type AdminState = ReturnType<typeof useAdminState>;
export const AdminContext = createContext<AdminState | null>(null);

export function useAdmin(): AdminState {
  const ctx = useContext(AdminContext);
  if (!ctx) throw new Error('useAdmin outside AdminDashboard');
  return ctx;
}
