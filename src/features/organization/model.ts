import { z } from 'zod';
import { profileSchema } from '../../shared/account';
import { idSchema } from '../../shared/workspace-access';

export const organizationSchema = z.object({ id: idSchema, name: z.string() });
export const organizationUserSchema = z.object({
  id: idSchema,
  username: z.string(),
  first_name: z.string(),
  last_name: z.string(),
});
export const organizationMembershipSchema = z.object({
  id: idSchema,
  tenant: idSchema,
  user: idSchema,
});
export const createdMembershipSchema = organizationMembershipSchema.extend({
  user: organizationUserSchema,
});

export const newMemberFields = profileSchema
  .pick({ first_name: true, last_name: true })
  .extend({
    username: z
      .string()
      .trim()
      .min(1, 'enterUsername')
      .max(150, 'usernameRules')
      .regex(/^[\p{L}\p{N}@.+_-]+$/u, 'usernameRules'),
    password: z.string().min(1, 'enterPassword'),
    confirmation: z.string(),
  })
  .refine(({ password, confirmation }) => password === confirmation, {
    path: ['confirmation'],
    error: 'passwordMismatch',
  });

export type Organization = z.infer<typeof organizationSchema>;
export type OrganizationUser = z.infer<typeof organizationUserSchema>;
export type CreateMember = Omit<z.infer<typeof newMemberFields>, 'confirmation'>;

export const organizationMembersPath = '/organization/members';
export const membersPath = (id: number) => `${organizationMembersPath}/${id}`;
