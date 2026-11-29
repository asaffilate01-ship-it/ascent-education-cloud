import {cleanup, fireEvent, render, screen} from '@testing-library/react';
import {afterEach, expect, it, vi} from 'vitest';
import DeferredStudyCalculator from '@/components/promo/DeferredStudyCalculator';

const calculator = vi.hoisted(() => ({unavailable: true}));
vi.mock('@/components/StudySavingsCalculator', () => ({default: () => {
  if (calculator.unavailable) throw new Error('Synthetic optional calculator failure');
  return <label>Own cost estimate<input /></label>;
}}));
const initialAddress = window.location.href, initialHistoryState = window.history.state;
afterEach(() => {
  cleanup(); vi.restoreAllMocks();
  window.history.replaceState(initialHistoryState, '', initialAddress);
});

it.each(['#study-options', '#study-costs'])('keeps discovery available and reloads only on request while preserving filters and history from %s', async hash => {
  const reported = vi.spyOn(console, 'error').mockImplementation(() => {});
  const historyState = {idx: 2, key: 'study-entry', usr: {source: 'discovery'}};
  window.history.replaceState(historyState, '', '/study?q=chemistry&category=School+tuition&utm_source=centre' + hash);
  const location = window.location, reload = vi.fn();
  vi.spyOn(window, 'location', 'get').mockReturnValue({...location, reload});
  const replace = vi.spyOn(window.history, 'replaceState');
  calculator.unavailable = true;
  render(<main><h1>Find a course</h1><DeferredStudyCalculator /></main>);
  expect(await screen.findByRole('alert', {name: 'Study cost comparison'})).toHaveTextContent('Study cost comparison unavailable');
  expect(screen.getByRole('heading', {name: 'Find a course'})).toBeInTheDocument();
  expect(screen.getAllByRole('main')).toHaveLength(1);
  expect(reported).toHaveBeenCalled();
  calculator.unavailable = false;
  expect(screen.queryByLabelText('Own cost estimate')).toBeNull();
  expect(reload).not.toHaveBeenCalled();
  expect(replace).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', {name: 'Reload cost comparison'}));
  expect(reload).toHaveBeenCalledOnce();
  expect(replace).toHaveBeenCalledOnce();
  expect(replace.mock.calls[0][0]).toEqual(historyState);
  expect(location.href).toBe(location.origin + '/study?q=chemistry&category=School+tuition&utm_source=centre#study-costs');
  expect(window.history.state).toEqual(historyState);
  expect(screen.getByRole('heading', {name: 'Find a course'})).toBeInTheDocument();
});
