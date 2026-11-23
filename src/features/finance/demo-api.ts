import { z } from 'zod';
import { ApiError } from '../../shared/http';
import {
  accountTypeSchema,
  bankSchema,
  checkOptionSchema,
  checkSchema,
  recordId,
  type AccountTypeInput,
  type BankInput,
  type Check,
  type CheckCatalog,
  type CheckFilters,
  type CheckInput,
  type CheckOptionInput,
} from './model';

const storageKey = 'dall.demo.finance.v2';
const legacyKey = 'dall.demo.finance.v1';
const demoCheckSchema = checkSchema.extend({ amount: z.string().regex(/^-?\d+(?:\.\d{1,2})?$/) });
const initialAccountTypes = [{ id: 1, name: 'Current account', tenant: 1 }];

function migrateTenant(record: unknown) {
  if (record && typeof record === 'object' && 'organization' in record && !('tenant' in record)) {
    return { ...record, tenant: record.organization };
  }
  return record;
}

const demoBankSchema = z.preprocess(
  migrateTenant,
  z.union([
    bankSchema,
    bankSchema
      .pick({ id: true, account_number: true, tenant: true })
      .extend({ name: z.string() })
      .transform(({ name, ...bank }) => ({
        ...bank,
        bank_name: name,
        branch_name: '',
        iban: '',
        account_type: 1,
      })),
  ]),
);
const demoOptionSchema = z.preprocess(
  migrateTenant,
  checkOptionSchema.extend({ tenant: recordId.default(1) }),
);
const legacyStatuses = ['pending', 'cleared', 'returned', 'voided'] as const;
const ledgerSchema = z.object({
  banks: z.array(demoBankSchema),
  accountTypes: z
    .array(z.preprocess(migrateTenant, accountTypeSchema))
    .default(initialAccountTypes),
  checks: z.array(demoCheckSchema),
  types: z.array(demoOptionSchema),
  statuses: z.array(demoOptionSchema),
  nextBank: z.int().positive(),
  nextAccountType: z.int().positive().default(2),
  nextCheck: z.int().positive(),
  nextOption: z.int().positive(),
});
type Ledger = z.infer<typeof ledgerSchema>;

const initial: Ledger = {
  nextBank: 3,
  nextAccountType: 2,
  nextCheck: 5,
  nextOption: 9,
  accountTypes: initialAccountTypes,
  banks: [
    {
      id: 1,
      bank_name: 'Saman Bank',
      branch_name: '',
      account_number: '00108260052',
      iban: '120000000000001082600520',
      tenant: 1,
      account_type: 1,
    },
    {
      id: 2,
      bank_name: 'بانک ملت',
      branch_name: '',
      account_number: '01065403217',
      iban: '340000000000010654032170',
      tenant: 1,
      account_type: 1,
    },
  ],
  types: [
    { id: 1, name: 'Customer check', type: 'received', tenant: 1 },
    { id: 2, name: 'Supplier check', type: 'issued', tenant: 1 },
  ],
  statuses: [
    { id: 1, name: 'Pending', type: 'received', tenant: 1 },
    { id: 2, name: 'Cleared', type: 'received', tenant: 1 },
    { id: 3, name: 'Returned', type: 'received', tenant: 1 },
    { id: 4, name: 'Voided', type: 'received', tenant: 1 },
    { id: 5, name: 'Pending', type: 'issued', tenant: 1 },
    { id: 6, name: 'Cleared', type: 'issued', tenant: 1 },
    { id: 7, name: 'Returned', type: 'issued', tenant: 1 },
    { id: 8, name: 'Voided', type: 'issued', tenant: 1 },
  ],
  checks: [
    {
      id: 1,
      sayad_id: '008412',
      purpose: 'Invoice payment',
      drawer: 'Arman Trading',
      payee: null,
      amount: '24000000',
      due_date: '2026-12-10',
      status: 1,
      type: 1,
      description: '',
    },
    {
      id: 2,
      sayad_id: '007344',
      purpose: 'Invoice payment',
      drawer: 'توسعه سازه آریا',
      payee: null,
      amount: '8500000',
      due_date: '2026-11-18',
      status: 2,
      type: 1,
      description: '',
    },
    {
      id: 3,
      sayad_id: '003291',
      purpose: 'Materials',
      drawer: null,
      payee: 'پارس تأمین',
      amount: '12000000',
      due_date: '2026-12-05',
      status: 5,
      type: 2,
      description: '',
    },
    {
      id: 4,
      sayad_id: '003290',
      purpose: 'Materials',
      drawer: null,
      payee: 'Novin Supplies',
      amount: '5400000',
      due_date: '2026-11-12',
      status: 6,
      type: 2,
      description: '',
    },
  ],
};

const legacyLedgerSchema = ledgerSchema
  .pick({ banks: true, nextBank: true, nextCheck: true })
  .extend({
    checks: z.array(
      z.object({
        id: z.int(),
        number: z.string(),
        counterparty: z.string(),
        amount: z.string(),
        due_date: z.iso.date(),
        direction: z.enum(['received', 'issued']),
        status: z.enum(legacyStatuses),
        notes: z.string(),
      }),
    ),
  });

function readLedger(): Ledger {
  const saved = localStorage.getItem(storageKey);
  if (saved !== null) return ledgerSchema.parse(JSON.parse(saved));
  const ledger = structuredClone(initial);
  const legacy = localStorage.getItem(legacyKey);
  if (!legacy) return ledger;
  const { checks, ...banksAndIds } = legacyLedgerSchema.parse(JSON.parse(legacy));
  return {
    ...ledger,
    ...banksAndIds,
    checks: checks.map(
      ({ id, number, counterparty, direction, status, due_date, amount, notes }) => ({
        id,
        sayad_id: number,
        purpose: '',
        description: notes,
        amount,
        due_date,
        drawer: direction === 'received' ? counterparty : null,
        payee: direction === 'issued' ? counterparty : null,
        type: direction === 'received' ? 1 : 2,
        status: legacyStatuses.indexOf(status) + (direction === 'received' ? 1 : 5),
      }),
    ),
  };
}

function writeLedger(ledger: Ledger) {
  localStorage.setItem(storageKey, JSON.stringify(ledger));
}

function find<T extends { id: number }>(records: T[], id: number): T {
  const record = records.find((item) => item.id === id);
  if (!record) throw new ApiError('notFound', 404);
  return record;
}

export const demoBanks = {
  async list() {
    return readLedger().banks;
  },
  async detail(id: number) {
    return find(readLedger().banks, id);
  },
  async save(values: BankInput, id?: number) {
    const ledger = readLedger();
    if (
      !ledger.accountTypes.some(
        (type) => type.id === values.account_type && type.tenant === values.tenant,
      )
    ) {
      throw new ApiError('invalidRequest', 400, { account_type: 'invalidRequest' });
    }
    const record = { ...values, id: id ?? ledger.nextBank++ };
    if (id === undefined) ledger.banks.push(record);
    else Object.assign(find(ledger.banks, id), record);
    writeLedger(ledger);
    return record;
  },
  async remove(id: number) {
    const ledger = readLedger();
    find(ledger.banks, id);
    ledger.banks = ledger.banks.filter((bank) => bank.id !== id);
    writeLedger(ledger);
  },
};

export const demoAccountTypes = {
  async list() {
    return readLedger().accountTypes;
  },
  async detail(id: number) {
    return find(readLedger().accountTypes, id);
  },
  async save(values: AccountTypeInput, id?: number) {
    const ledger = readLedger();
    const record = { ...values, id: id ?? ledger.nextAccountType++ };
    if (id === undefined) ledger.accountTypes.push(record);
    else Object.assign(find(ledger.accountTypes, id), record);
    writeLedger(ledger);
    return record;
  },
  async remove(id: number) {
    const ledger = readLedger();
    find(ledger.accountTypes, id);
    if (ledger.banks.some((bank) => bank.account_type === id))
      throw new ApiError('recordInUse', 409);
    ledger.accountTypes = ledger.accountTypes.filter((type) => type.id !== id);
    writeLedger(ledger);
  },
};

export const demoChecks = {
  async list({ types, statuses, dateFrom, dateTo }: CheckFilters = {}) {
    return readLedger().checks.filter(
      ({ type, status, due_date }) =>
        (!types?.length || types.includes(type)) &&
        (!statuses?.length || statuses.includes(status)) &&
        (!dateFrom || due_date >= dateFrom) &&
        (!dateTo || due_date <= dateTo),
    );
  },
  async detail(id: number) {
    return find(readLedger().checks, id);
  },
  async save(values: CheckInput, id?: number) {
    const ledger = readLedger();
    const { type: direction, tenant } = find(ledger.types, values.type);
    const status = find(ledger.statuses, values.status);
    if (status.type !== direction || status.tenant !== tenant) {
      throw new ApiError('invalidRequest', 400, { status: 'invalidRequest' });
    }
    const record: Check = {
      ...values,
      id: id ?? ledger.nextCheck++,
      drawer: direction === 'received' ? (values.drawer ?? null) : null,
      payee: direction === 'issued' ? (values.payee ?? null) : null,
    };
    if (id === undefined) ledger.checks.push(record);
    else Object.assign(find(ledger.checks, id), record);
    writeLedger(ledger);
    return record;
  },
  async remove(id: number) {
    const ledger = readLedger();
    find(ledger.checks, id);
    ledger.checks = ledger.checks.filter((check) => check.id !== id);
    writeLedger(ledger);
  },
};

export const demoCheckOptions = {
  async list(catalog: CheckCatalog) {
    return readLedger()[catalog];
  },
  async detail(catalog: CheckCatalog, id: number) {
    return find(readLedger()[catalog], id);
  },
  async save(catalog: CheckCatalog, values: CheckOptionInput, id?: number) {
    const ledger = readLedger();
    const record = { ...values, id: id ?? ledger.nextOption++ };
    if (id === undefined) ledger[catalog].push(record);
    else Object.assign(find(ledger[catalog], id), record);
    writeLedger(ledger);
    return record;
  },
  async remove(catalog: CheckCatalog, id: number) {
    const ledger = readLedger();
    find(ledger[catalog], id);
    const field = catalog === 'types' ? 'type' : 'status';
    if (ledger.checks.some((check) => check[field] === id)) throw new ApiError('recordInUse', 409);
    ledger[catalog] = ledger[catalog].filter((option) => option.id !== id);
    writeLedger(ledger);
  },
};
