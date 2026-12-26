import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canStaffAccessTab,
  hydrateEditableStaffPermissions,
} from './staffPermissionHelpers.ts';

test('owner, null staff, and admin role have full access including live-chat', () => {
  assert.equal(
    canStaffAccessTab({ isAdmin: true, staffRole: 'owner', currentStaff: null, tabId: 'live-chat' }),
    true
  );
  assert.equal(
    canStaffAccessTab({
      isAdmin: true,
      staffRole: 'admin',
      currentStaff: { role: 'admin', permissions: [], explicitLiveChatPermission: true },
      tabId: 'live-chat',
    }),
    true
  );
  assert.equal(
    canStaffAccessTab({ isAdmin: false, staffRole: 'owner', currentStaff: null, tabId: 'live-chat' }),
    false
  );
});

test('staff granted live-chat alone can access live-chat without orders', () => {
  const supportStaff = {
    role: 'employee' as const,
    permissions: ['live-chat', 'profile'],
    explicitLiveChatPermission: true,
  };
  assert.equal(
    canStaffAccessTab({ isAdmin: true, staffRole: 'employee', currentStaff: supportStaff, tabId: 'live-chat' }),
    true
  );
  assert.equal(
    canStaffAccessTab({ isAdmin: true, staffRole: 'employee', currentStaff: supportStaff, tabId: 'orders' }),
    false
  );
});

test('explicitly unchecking live-chat revokes access even when orders is checked', () => {
  const ordersOnlyStaff = {
    role: 'manager' as const,
    permissions: ['overview', 'orders', 'products'],
    explicitLiveChatPermission: true,
  };
  assert.equal(
    canStaffAccessTab({ isAdmin: true, staffRole: 'manager', currentStaff: ordersOnlyStaff, tabId: 'orders' }),
    true
  );
  assert.equal(
    canStaffAccessTab({ isAdmin: true, staffRole: 'manager', currentStaff: ordersOnlyStaff, tabId: 'live-chat' }),
    false
  );
});

test('legacy staff with orders and no explicit flag preserve existing live-chat access', () => {
  const legacyStaff = {
    role: 'employee' as const,
    permissions: ['overview', 'orders'],
  };
  assert.equal(
    canStaffAccessTab({ isAdmin: true, staffRole: 'employee', currentStaff: legacyStaff, tabId: 'live-chat' }),
    true
  );
  assert.deepEqual(hydrateEditableStaffPermissions(legacyStaff), ['overview', 'orders', 'live-chat']);
  assert.deepEqual(
    hydrateEditableStaffPermissions({ permissions: ['orders'], explicitLiveChatPermission: true }),
    ['orders']
  );
});
