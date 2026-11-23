import { z } from 'zod';
import { checkDirections } from './routes';

export const recordId = z.int().positive();
export function routeId(value: string | undefined) {
  return value && /^\d+$/.test(value) ? Number(value) : undefined;
}

const requiredText = (max: number) => z.string().trim().min(1, 'requiredValue').max(max, 'tooLong');
export const tenantValue = z.string().regex(/^[1-9]\d*$/, 'chooseTenant');

export const bankSchema = z.object({
  id: recordId,
  bank_name: z.string(),
  branch_name: z.string().default(''),
  account_number: z.string(),
  iban: z.string(),
  tenant: recordId,
  account_type: recordId,
});
export const bankInput = z.object({
  bank_name: requiredText(255),
  branch_name: z.string().trim().max(100, 'tooLong'),
  account_number: requiredText(20),
  iban: requiredText(24),
  tenant: tenantValue,
  account_type: z.string().regex(/^[1-9]\d*$/, 'chooseAccountType'),
});
export type Bank = z.infer<typeof bankSchema>;
export type BankFormValues = z.infer<typeof bankInput>;
export type BankInput = Omit<Bank, 'id'>;

export const accountTypeSchema = z.object({
  id: recordId,
  name: z.string(),
  tenant: recordId,
});
export type AccountType = z.infer<typeof accountTypeSchema>;
export type AccountTypeInput = Omit<AccountType, 'id'>;

export const checkOptionSchema = accountTypeSchema.extend({
  type: z.enum(checkDirections),
});
export type CheckOption = z.infer<typeof checkOptionSchema>;
export type CheckOptionInput = Omit<CheckOption, 'id'>;
export const checkCatalogs = ['types', 'statuses'] as const;
export type CheckCatalog = (typeof checkCatalogs)[number];
export type CheckFilters = {
  types?: readonly number[];
  statuses?: readonly number[];
  dateFrom?: string;
  dateTo?: string;
};
export const checkAmountSchema = z.string().regex(/^[1-9]\d{0,17}$/);
export const checkSchema = z.object({
  id: recordId,
  purpose: z.string(),
  description: z.string().default(''),
  sayad_id: z.string(),
  due_date: z.iso.date({ error: 'invalidDate' }),
  amount: checkAmountSchema.or(z.literal('1000000000000000000')),
  drawer: z.string().nullable().default(null),
  payee: z.string().nullable().default(null),
  type: recordId,
  status: recordId,
});
export type Check = z.infer<typeof checkSchema>;
export type CheckInput = Omit<Check, 'id' | 'drawer' | 'payee'> &
  ({ drawer: Check['drawer']; payee?: never } | { payee: Check['payee']; drawer?: never });
