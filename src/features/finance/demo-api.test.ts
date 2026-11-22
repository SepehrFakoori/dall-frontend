import { afterEach, expect, it } from 'vitest';
import { demoBanks, demoChecks, demoCheckOptions } from './demo-api';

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
  await demoBanks.save({ name: 'Updated bank', account_number: '00052', organization: 1 }, 8);
  expect(await demoChecks.detail(9)).toEqual(check);
});
