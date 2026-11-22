import { z } from 'zod';

export const permissions = [
  'organization.member.read',
  'organization.user.create',
  'organization.unit.assign',
  'finance.bank.read',
  'finance.bank.write',
  'finance.check.read',
  'finance.check.write',
  'access.delegate_department',
] as const;
export const permissionSchema = z.enum(permissions);
export type Permission = z.infer<typeof permissionSchema>;

export const financePermissions = [
  'finance.bank.read',
  'finance.bank.write',
  'finance.check.read',
  'finance.check.write',
] as const satisfies readonly Permission[];
export const workspaceRoles = ['admin', 'hr', 'chief', 'member'] as const;
export const idSchema = z.int().positive();
const namedId = z.object({ id: idSchema, name: z.string() });
export const workspaceAccessSchema = z.object({
  version: z.literal(1),
  organization: namedId,
  department: namedId.nullable(),
  role: z.enum(workspaceRoles),
  permissions: z.array(permissionSchema),
  manage_permissions: z.boolean(),
});
export type WorkspaceAccess = z.infer<typeof workspaceAccessSchema>;
