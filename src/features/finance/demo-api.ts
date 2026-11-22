import { z } from 'zod';
import { ApiError } from '../../shared/http';
import {
  bankSchema,
  checkOptionSchema,
  checkSchema,
  type BankInput,
  type Check,
  type CheckCatalog,
  type CheckInput,
  type CheckOptionInput,
} from './model';

const storageKey = 'dall.demo.finance.v2';
const legacyKey = 'dall.demo.finance.v1';
const demoCheckSchema = checkSchema.extend({ amount: z.string().regex(/^-?\d+(?:\.\d{1,2})?$/) });
const legacyStatuses = ['pending', 'cleared', 'returned', 'voided'] as const;
const ledgerSchema = z.object({
  banks: z.array(bankSchema),
  checks: z.array(demoCheckSchema),
  types: z.array(checkOptionSchema),
  statuses: z.array(checkOptionSchema),
  nextBank: z.int().positive(),
  nextCheck: z.int().positive(),
  nextOption: z.int().positive(),
});
type Ledger = z.infer<typeof ledgerSchema>;

const initial: Ledger = {
  nextBank: 3,
  nextCheck: 5,
  nextOption: 9,
  banks: [
    { id: 1, name: 'Saman Bank', account_number: '00108260052', organization: 1 },
    { id: 2, name: 'بانک ملت', account_number: '01065403217', organization: 1 },
  ],
  types: [
    { id: 1, name: 'Customer check', type: 'received' },
    { id: 2, name: 'Supplier check', type: 'issued' },
  ],
  statuses: [
    { id: 1, name: 'Pending', type: 'received' },
    { id: 2, name: 'Cleared', type: 'received' },
    { id: 3, name: 'Returned', type: 'received' },
    { id: 4, name: 'Voided', type: 'received' },
    { id: 5, name: 'Pending', type: 'issued' },
    { id: 6, name: 'Cleared', type: 'issued' },
    { id: 7, name: 'Returned', type: 'issued' },
    { id: 8, name: 'Voided', type: 'issued' },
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

export const demoChecks = {
  async list() {
    return readLedger().checks;
  },
  async detail(id: number) {
    return find(readLedger().checks, id);
  },
  async save(values: CheckInput, id?: number) {
    const ledger = readLedger();
    const direction = find(ledger.types, values.type).type;
    if (find(ledger.statuses, values.status).type !== direction) {
      throw new ApiError('invalidRequest', 400, { status: 'invalidRequest' });
    }
    const record: Check = { ...values, id: id ?? ledger.nextCheck++ };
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
