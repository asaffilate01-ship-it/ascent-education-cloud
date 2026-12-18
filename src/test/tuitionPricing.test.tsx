import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { expect, it } from 'vitest';
import { TuitionPricing } from '@/components/school/TuitionPricing';
import { feeOptions } from '@/lib/januaryFees';
import { tuitionQuote } from '@/lib/tuitionPricing';

it('uses the advertised rate for two subjects only across every board and mode', () => {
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
  for (const option of feeOptions.tuition)
    expect(option.unit).toBe('month for 2 subjects');
  for (const rate of matrix.flat()) {
    expect(tuitionQuote(2, rate)).toEqual({
      count: 2,
      monthly: rate,
      sessions: 6,
      minutes: 270,
    });
    for (const count of [1, 3, 4]) expect(tuitionQuote(count, rate)).toBeNull();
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
  expect(screen.getByText('PKR 3,000')).toBeVisible();
  fireEvent.change(screen.getByLabelText('Compare tuition by class'), {
    target: { value: 'intl12' },
  });
  expect(screen.getByText('PKR 10,000')).toBeVisible();
  fireEvent.change(screen.getByLabelText('Compare tuition by study mode'), {
    target: { value: 'centre' },
  });
  expect(screen.getByText('PKR 14,000')).toBeVisible();
  expect(screen.getByRole('link')).toHaveAttribute(
    'href',
    '/fees?programme=tuition&option=intl12&mode=centre',
  );
});
