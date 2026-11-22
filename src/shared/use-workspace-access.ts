import { financePermissions, workspaceAccessSchema, type Permission } from './workspace-access';
import { useSession } from './session';

export function useWorkspaceAccess() {
  const { user } = useSession();
  const access = workspaceAccessSchema.safeParse(user?.workspace_access).data;
  // An older session can still use the existing server-authorized Finance endpoints.
  const legacyFinance = user !== null && user.workspace_access === undefined;
  const can = (permission: Permission) =>
    access?.permissions.includes(permission) ??
    (legacyFinance &&
      financePermissions.some((financePermission) => financePermission === permission));
  return {
    access,
    can,
    people: can('organization.member.read') || can('organization.user.create'),
    managePermissions: access?.manage_permissions === true,
  };
}
