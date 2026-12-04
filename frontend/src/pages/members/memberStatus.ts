import type { Member } from './types';

export function getMemberBadgeLabel(member: Member): string {
  const isFrozen = member.active_membership?.status === 'frozen';
  return isFrozen ? 'FROZEN' : member.status;
}

export function isMemberFrozen(member: Member): boolean {
  return member.active_membership?.status === 'frozen';
}
