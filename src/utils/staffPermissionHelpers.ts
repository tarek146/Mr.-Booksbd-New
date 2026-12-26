import type { AdminStaffMember } from '../types';

export interface StaffAccessInput {
  isAdmin: boolean;
  staffRole: string | null;
  currentStaff: Pick<AdminStaffMember, 'role' | 'permissions' | 'explicitLiveChatPermission'> | null;
  tabId: string;
}

/**
 * Resolves whether the signed-in admin or staff member can access a given Admin tab.
 * Preserves legacy `orders` -> `live-chat` access only until `explicitLiveChatPermission`
 * is saved via the Staff & Roles form, after which the `live-chat` checkbox is authoritative.
 */
export function canStaffAccessTab({
  isAdmin,
  staffRole,
  currentStaff,
  tabId,
}: StaffAccessInput): boolean {
  if (!isAdmin) return false;
  if (tabId === 'profile') return true;
  if (staffRole === 'owner' || !currentStaff) return true;
  if (currentStaff.role === 'admin') return true;

  if (!Array.isArray(currentStaff.permissions)) return false;

  if (currentStaff.permissions.includes(tabId)) return true;
  if (tabId === 'courier' && currentStaff.permissions.includes('orders')) return true;
  if (tabId === 'capi' && currentStaff.permissions.includes('settings')) return true;
  if (
    tabId === 'coupons' &&
    (currentStaff.permissions.includes('special-offer') || currentStaff.permissions.includes('orders'))
  ) {
    return true;
  }
  if (
    tabId === 'live-chat' &&
    currentStaff.permissions.includes('orders') &&
    !currentStaff.explicitLiveChatPermission
  ) {
    return true;
  }
  if (
    tabId === 'publishers' &&
    (currentStaff.permissions.includes('authors') || currentStaff.permissions.includes('products'))
  ) {
    return true;
  }

  return false;
}

/**
 * Returns the initial checkbox list when editing a staff member so legacy records
 * with implicit `orders` -> `live-chat` access accurately show Live Chat Box checked.
 */
export function hydrateEditableStaffPermissions(
  staff: Pick<AdminStaffMember, 'permissions' | 'explicitLiveChatPermission'>
): string[] {
  const base = Array.isArray(staff.permissions) ? [...staff.permissions] : [];
  if (
    !staff.explicitLiveChatPermission &&
    base.includes('orders') &&
    !base.includes('live-chat')
  ) {
    base.push('live-chat');
  }
  return base;
}
