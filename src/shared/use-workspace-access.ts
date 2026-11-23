import { financePermissions, workspaceAccessSchema, type Permission } from './workspace-access';
import { useSession } from './session';
import { demoMode } from './account-api';

export function useWorkspaceAccess() {
  const { user } = useSession();
  const access = workspaceAccessSchema.safeParse(user?.workspace_access).data;
  // An older session can still use the existing server-authorized Finance endpoints.
  const legacySession = user !== null && user.workspace_access === undefined;
  const can = (permission: Permission) =>
    access?.permissions.includes(permission) ??
    (legacySession &&
      financePermissions.some((financePermission) => financePermission === permission));
  const manageOrganizationMembers = !demoMode && (legacySession || can('organization.user.create'));
  return {
    access,
    can,
    people: can('organization.member.read') || can('organization.user.create'),
    organizationMembers:
      manageOrganizationMembers || (!demoMode && can('organization.member.read')),
    manageOrganizationMembers,
    managePermissions: access?.manage_permissions === true,
  };
}
