import { z } from 'zod';
import {
  idSchema,
  permissionSchema,
  workspaceRoles,
  type Permission,
} from '../../shared/workspace-access';

const teamSchema = z.object({ id: idSchema, name: z.string() });
export const departmentSchema = teamSchema.extend({ teams: z.array(teamSchema) });
export const membershipSchema = z.object({
  department_id: idSchema.nullable(),
  team_id: idSchema.nullable(),
});
const permissions = z.array(permissionSchema);
const scopeAccess = z.object({ granted: permissions, editable: permissions });
export const personSchema = membershipSchema.extend({
  id: idSchema,
  username: z.string(),
  role: z.enum(workspaceRoles),
  can_assign: z.boolean(),
  organization_access: scopeAccess,
  department_access: scopeAccess,
});
export const directorySchema = z.object({
  departments: z.array(departmentSchema),
  assignable_departments: z.array(idSchema),
  members: z.array(personSchema),
});
export type Department = z.infer<typeof departmentSchema>;
export type Membership = z.infer<typeof membershipSchema>;
export type Person = z.infer<typeof personSchema>;
export type Directory = z.infer<typeof directorySchema>;
export type Scope = 'organization' | 'department';
export type PermissionChange = { scope: Scope; grant: Permission[]; revoke: Permission[] };
export type PermissionsUpdate = { department_id: number | null; changes: PermissionChange[] };
export type CreatePerson = Membership & { username: string; password: string };

export const peoplePath = '/people';
export const permissionsPath = '/permissions';
export const membershipPath = (id: number) => `${peoplePath}/${id}/membership`;
export const personPermissionsPath = (id: number) => `${permissionsPath}/${id}`;
