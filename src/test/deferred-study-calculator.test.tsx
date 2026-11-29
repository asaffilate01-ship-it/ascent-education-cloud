import {cleanup, fireEvent, render, screen} from '@testing-library/react';
import {afterEach, expect, it, vi} from 'vitest';
import DeferredStudyCalculator from '@/components/promo/DeferredStudyCalculator';

const calculator = vi.hoisted(() => ({unavailable: true}));
vi.mock('@/components/StudySavingsCalculator', () => ({default: () => {
  if (calculator.unavailable) throw new Error('Synthetic optional calculator failure');
  return <label>Own cost estimate<input /></label>;
}}));
afterEach(() => {cleanup(); vi.restoreAllMocks();});

it('keeps discovery available after an optional-tool failure and retries only on request', async () => {
  const reported = vi.spyOn(console, 'error').mockImplementation(() => {});
  calculator.unavailable = true;
  render(<main><h1>Find a course</h1><DeferredStudyCalculator /></main>);
  expect(await screen.findByRole('alert', {name: 'Study cost comparison'})).toHaveTextContent('Study cost comparison unavailable');
  expect(screen.getByRole('heading', {name: 'Find a course'})).toBeInTheDocument();
  expect(screen.getAllByRole('main')).toHaveLength(1);
  expect(reported).toHaveBeenCalled();
  calculator.unavailable = false;
  expect(screen.queryByLabelText('Own cost estimate')).toBeNull();
  fireEvent.click(screen.getByRole('button', {name: 'Retry cost comparison'}));
  expect(await screen.findByLabelText('Own cost estimate')).toBeInTheDocument();
  expect(screen.queryByRole('alert')).toBeNull();
  expect(screen.getByRole('heading', {name: 'Find a course'})).toBeInTheDocument();
});
