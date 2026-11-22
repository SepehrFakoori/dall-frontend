import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { AmountPreferenceProvider, useAmounts } from './amount-preference';

function Probe() {
  const { unit, setUnit } = useAmounts();
  return <button onClick={() => setUnit('toman')}>{unit}</button>;
}

it('restores a saved amount unit for its account and defaults other accounts to rial', () => {
  const account = (id: string) => (
    <AmountPreferenceProvider key={id} accountId={id}>
      <Probe />
    </AmountPreferenceProvider>
  );
  const view = render(account('currency-test-first'));
  fireEvent.click(screen.getByRole('button', { name: 'rial' }));
  expect(screen.getByRole('button', { name: 'toman' })).toBeVisible();
  view.rerender(account('currency-test-second'));
  expect(screen.getByRole('button', { name: 'rial' })).toBeVisible();
  view.rerender(account('currency-test-first'));
  expect(screen.getByRole('button', { name: 'toman' })).toBeVisible();
});
