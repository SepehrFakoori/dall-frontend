import { z } from 'zod';

export const profileSchema = z.object({
  first_name: z.string().trim().max(150, 'nameTooLong'),
  last_name: z.string().trim().max(150, 'nameTooLong'),
  email: z
    .string()
    .trim()
    .max(254, 'invalidEmail')
    .pipe(z.union([z.literal(''), z.email({ error: 'invalidEmail' })], { error: 'invalidEmail' })),
});

export type ProfileInput = z.infer<typeof profileSchema>;
export type Account = ProfileInput & { id: string; username: string; workspace_access?: unknown };

export const displayName = (user: Account) =>
  [user.first_name, user.last_name].filter(Boolean).join(' ') || user.username;
