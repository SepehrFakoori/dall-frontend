import type { MessageKey } from '../../shared/i18n/messages';
import type { Permission, WorkspaceAccess } from '../../shared/workspace-access';

export const roleLabels = {
  admin: 'adminRole',
  hr: 'hrRole',
  chief: 'chiefRole',
  member: 'memberRole',
} as const satisfies Record<WorkspaceAccess['role'], MessageKey>;

export const permissionLabels = {
  'organization.member.read': 'permissionViewPeople',
  'organization.user.create': 'permissionCreateUsers',
  'organization.unit.assign': 'permissionAssignUnits',
  'finance.bank.read': 'permissionViewBanks',
  'finance.bank.write': 'permissionManageBanks',
  'finance.check.read': 'permissionViewChecks',
  'finance.check.write': 'permissionManageChecks',
  'access.delegate_department': 'permissionDelegate',
} as const satisfies Record<Permission, MessageKey>;
