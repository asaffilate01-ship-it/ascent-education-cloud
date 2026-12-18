import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { expect, it } from 'vitest';
import { TuitionPricing } from '@/components/school/TuitionPricing';
import { feeOptions } from '@/lib/januaryFees';
import { tuitionQuote } from '@/lib/tuitionPricing';

it('prices every board and delivery mode per learner with one discount', () => {
  const matrix = [
    [3000, 4000],
    [3500, 4500],
    [4000, 5000],
    [4500, 5500],
    [6000, 8000],
    [7000, 11000],
    [9000, 13000],
    [10000, 14000],
  ];
  expect(feeOptions.tuition.map((o) => [o.online, o.centre])).toEqual(matrix);
  for (const rate of matrix.flat()) {
    for (const count of [1, 2, 3, 4]) {
      const monthly = (rate * [10, 18, 24, 28][count - 1]) / 10;
      expect(tuitionQuote(count, rate)).toEqual({
        count,
        monthly,
        discount: (count - 1) * 10,
        subtotal: rate * count,
        saving: rate * count - monthly,
        sessions: count * 3,
        minutes: 135 * count,
      });
    }
  }
  for (const count of [-1, 0, 1.5, 5, NaN])
    expect(tuitionQuote(count, 3000)).toBeNull();
});
it('keeps class and study mode in the enquiry link', () => {
  render(
    <MemoryRouter>
      <TuitionPricing full />
    </MemoryRouter>,
  );
  expect(screen.getByText('PKR 8,400')).toBeVisible();
  fireEvent.change(screen.getByLabelText('Compare tuition by class'), {
    target: { value: 'intl12' },
  });
  expect(screen.getByText('PKR 28,000')).toBeVisible();
  fireEvent.change(screen.getByLabelText('Compare tuition by study mode'), {
    target: { value: 'centre' },
  });
  expect(screen.getByText('PKR 39,200')).toBeVisible();
  expect(screen.getByRole('link')).toHaveAttribute(
    'href',
    '/fees?programme=tuition&option=intl12&mode=centre',
  );
});
