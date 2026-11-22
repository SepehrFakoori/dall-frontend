import { z } from 'zod';
import { checkDirections } from './routes';

export const recordId = z.int().positive();
export function routeId(value: string | undefined) {
  return value && /^\d+$/.test(value) ? Number(value) : undefined;
}

const requiredText = (max: number) => z.string().trim().min(1, 'requiredValue').max(max, 'tooLong');

export const bankSchema = z.object({
  id: recordId,
  name: z.string(),
  account_number: z.string(),
  organization: recordId,
});
export const bankInput = z.object({
  name: requiredText(255),
  account_number: requiredText(50),
  organization: z.string().regex(/^[1-9]\d*$/, 'chooseOrganization'),
});
export type Bank = z.infer<typeof bankSchema>;
export type BankFormValues = z.infer<typeof bankInput>;
export type BankInput = Omit<Bank, 'id'>;

export const organizationSchema = z.object({ id: recordId, name: z.string() });

export const checkOptionSchema = z.object({
  id: recordId,
  name: z.string(),
  type: z.enum(checkDirections),
});
export type CheckOption = z.infer<typeof checkOptionSchema>;
export type CheckOptionInput = Omit<CheckOption, 'id'>;
export const checkCatalogs = ['types', 'statuses'] as const;
export type CheckCatalog = (typeof checkCatalogs)[number];
export const checkAmountSchema = z.string().regex(/^-?(?:\d{1,8}(?:\.\d{0,2})?|\.\d{1,2})$/);
export const checkSchema = z.object({
  id: recordId,
  purpose: z.string(),
  description: z.string().default(''),
  sayad_id: z.string(),
  due_date: z.iso.date({ error: 'invalidDate' }),
  amount: checkAmountSchema,
  drawer: z.string().nullable().default(null),
  payee: z.string().nullable().default(null),
  type: recordId,
  status: recordId,
});
export type Check = z.infer<typeof checkSchema>;
export type CheckInput = Omit<Check, 'id'>;
