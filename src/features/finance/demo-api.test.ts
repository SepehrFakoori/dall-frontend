import { afterEach, expect, it } from 'vitest';
import { demoAccountTypes, demoBanks, demoChecks, demoCheckOptions } from './demo-api';

afterEach(() => {
  localStorage.removeItem('dall.demo.finance.v1');
  localStorage.removeItem('dall.demo.finance.v2');
});

it('preserves older local demo records while adapting them to the new check fields', async () => {
  localStorage.setItem(
    'dall.demo.finance.v1',
    JSON.stringify({
      nextBank: 9,
      nextCheck: 10,
      banks: [{ id: 8, name: 'Existing bank', account_number: '00052', organization: 1 }],
      checks: [
        {
          id: 9,
          direction: 'issued',
          number: '00051',
          counterparty: 'Supplier',
          amount: '240000000',
          due_date: '2026-12-10',
          status: 'cleared',
          bank: '8',
          notes: 'Original notes',
        },
      ],
    }),
  );
  const [check] = await demoChecks.list();
  const types = await demoCheckOptions.list('types');
  expect(types.find(({ id }) => id === check.type)?.type).toBe('issued');
  expect(check).toMatchObject({
    id: 9,
    sayad_id: '00051',
    payee: 'Supplier',
    amount: '240000000',
    description: 'Original notes',
  });
  expect(await demoBanks.detail(8)).toMatchObject({ bank_name: 'Existing bank', account_type: 1 });
  await demoBanks.save(
    {
      bank_name: 'Updated bank',
      branch_name: 'Central',
      account_number: '00052',
      iban: '120000000000000000000052',
      tenant: 1,
      account_type: 1,
    },
    8,
  );
  expect(await demoChecks.detail(9)).toEqual(check);
});

it('loads saved finance catalogs from before the tenant field rename', async () => {
  const accountType = { id: 12, name: 'Savings', organization: 3 };
  const checkType = { id: 13, name: 'Customer', type: 'received', organization: 3 };
  const checkStatus = { id: 14, name: 'Pending', type: 'received', organization: 3 };
  localStorage.setItem(
    'dall.demo.finance.v2',
    JSON.stringify({
      banks: [],
      accountTypes: [accountType],
      checks: [],
      types: [checkType],
      statuses: [checkStatus],
      nextBank: 1,
      nextAccountType: 13,
      nextCheck: 1,
      nextOption: 15,
    }),
  );
  expect(await demoAccountTypes.list()).toEqual([{ id: 12, name: 'Savings', tenant: 3 }]);
  expect(await demoCheckOptions.list('types')).toMatchObject([{ id: 13, tenant: 3 }]);
  expect(await demoCheckOptions.list('statuses')).toMatchObject([{ id: 14, tenant: 3 }]);
});
