import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import NotificationBell from '@/components/NotificationBell';

const mocks = vi.hoisted(() => ({
  user: { id: 'student-a', tenantId: 'centre-a' },
  load: vi.fn(),
  markRead: vi.fn(),
  from: vi.fn(),
  removeChannel: vi.fn(),
  reads: [] as { table: string; filters: [string, string][]; limit: number }[],
  writes: [] as { table: string; values: unknown; filters: [string, string][] }[],
}));

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: mocks.user }) }));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: mocks.from,
    channel: () => {
      const channel = { on: () => channel, subscribe: () => channel };
      return channel;
    },
    removeChannel: mocks.removeChannel,
  },
}));

const notification = {
  id: 'notification-a',
  title: 'Feedback is ready for your business communication assignment',
  message: 'Open the notification centre to review the full update from your lecturer.',
  type: 'academic',
  severity: 'info',
  read: false,
  created_at: '2026-11-29T08:00:00Z',
};

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>(done => { resolve = done; });
  return { promise, resolve };
}

function bell() {
  return <MemoryRouter><NotificationBell /></MemoryRouter>;
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.user = { id: 'student-a', tenantId: 'centre-a' };
  mocks.reads = [];
  mocks.writes = [];
  mocks.load.mockReset().mockResolvedValue({ data: [notification], error: null });
  mocks.markRead.mockReset().mockResolvedValue({ data: { id: notification.id }, error: null });
  mocks.from.mockImplementation((table: string) => {
    const filters: [string, string][] = [];
    let values: unknown;
    const query = {
      select: () => query,
      eq: (column: string, value: string) => { filters.push([column, value]); return query; },
      order: () => query,
      limit: (limit: number) => {
        mocks.reads.push({ table, filters: [...filters], limit });
        return mocks.load();
      },
      update: (update: unknown) => { values = update; return query; },
      single: () => {
        mocks.writes.push({ table, values, filters: [...filters] });
        return mocks.markRead();
      },
    };
    return query;
  });
});

afterEach(cleanup);

it('opens a named notification dialog and restores keyboard focus to its trigger on Escape', async () => {
  render(bell());
  const trigger = await screen.findByRole('button', { name: 'Notifications, 1 unread' });
  trigger.focus();
  fireEvent.click(trigger);
  const panel = await screen.findByRole('dialog', { name: 'Recent notifications' });
  expect(trigger).toHaveAttribute('aria-haspopup', 'dialog');
  expect(trigger).toHaveAttribute('aria-expanded', 'true');
  expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  const close = within(panel).getByRole('button', { name: 'Close notifications' });
  await waitFor(() => expect(close).toHaveFocus());
  expect(within(panel).getByText(notification.title)).toBeVisible();
  expect(within(panel).getByText(notification.message)).toBeVisible();
  fireEvent.keyDown(close, { key: 'Escape' });
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  await waitFor(() => expect(trigger).toHaveFocus());
  expect(trigger).toHaveAttribute('aria-expanded', 'false');
});

it('keeps a failed read distinct from an empty list and offers the existing notification centre route', async () => {
  mocks.load.mockResolvedValue({ data: null, error: { message: 'Read unavailable' } });
  render(bell());
  fireEvent.click(screen.getByRole('button', { name: 'Notifications' }));
  const panel = await screen.findByRole('dialog', { name: 'Recent notifications' });
  expect(await within(panel).findByRole('alert')).toHaveTextContent('Notifications could not be loaded.');
  expect(within(panel).queryByText('No notifications')).not.toBeInTheDocument();
  expect(within(panel).getByRole('link', { name: 'View all notifications' })).toHaveAttribute('href', '/notifications');
  expect(mocks.reads).toEqual([{ table: 'notifications', filters: [['user_id', 'student-a'],['tenant_id','centre-a']], limit: 10 }]);
  expect(mocks.writes).toEqual([]);
});

it('retains unread state until the exact mark-read receipt is confirmed and permits a failed attempt to be retried', async () => {
  const attempt = deferred<{ data: { id: string } | null; error: null }>();
  mocks.markRead.mockReturnValueOnce(attempt.promise);
  render(bell());
  fireEvent.click(await screen.findByRole('button', { name: 'Notifications, 1 unread' }));
  const panel = await screen.findByRole('dialog', { name: 'Recent notifications' });
  const unread = within(panel).getByRole('button', { name: `Mark as read: ${notification.title}` });
  fireEvent.click(unread);
  expect(screen.getByRole('button', { name: 'Notifications, 1 unread' })).toBeInTheDocument();
  expect(within(panel).getByRole('button', { name: `Mark as read: ${notification.title}` })).toBeInTheDocument();
  await act(async () => { attempt.resolve({ data: { id: 'different-notification' }, error: null }); });
  expect(await within(panel).findByRole('alert')).toHaveTextContent('Read status could not be confirmed. Please retry.');
  expect(screen.getByRole('button', { name: 'Notifications, 1 unread' })).toBeInTheDocument();
  fireEvent.click(unread);
  expect(await within(panel).findByRole('button', { name: `Read notification: ${notification.title}` })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Notifications' })).toBeInTheDocument();
  expect(within(panel).queryByRole('alert')).not.toBeInTheDocument();
  expect(mocks.writes).toEqual(Array.from({ length: 2 }, () => ({
    table: 'notifications', values: { read: true }, filters: [['user_id', 'student-a'],['tenant_id','centre-a'],['id', notification.id]],
  })));
});

it('closes the old panel and ignores a late receipt after the signed-in account changes', async () => {
  const attempt = deferred<{ data: { id: string }; error: null }>();
  mocks.markRead.mockReturnValueOnce(attempt.promise);
  const view = render(bell());
  fireEvent.click(await screen.findByRole('button', { name: 'Notifications, 1 unread' }));
  fireEvent.click(screen.getByRole('button', { name: `Mark as read: ${notification.title}` }));

  mocks.user = { id: 'student-b', tenantId: 'centre-b' };
  mocks.load.mockResolvedValue({ data: [], error: null });
  view.rerender(bell());
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  await act(async () => { attempt.resolve({ data: { id: notification.id }, error: null }); });
  fireEvent.click(screen.getByRole('button', { name: 'Notifications' }));
  const panel = await screen.findByRole('dialog', { name: 'Recent notifications' });
  expect(await within(panel).findByText('No notifications')).toBeInTheDocument();
  expect(within(panel).queryByText(notification.title)).not.toBeInTheDocument();
  expect(within(panel).queryByRole('alert')).not.toBeInTheDocument();
  expect(mocks.reads.at(-1)?.filters).toEqual([['user_id', 'student-b'],['tenant_id','centre-b']]);
});

it('refreshes after returning to the app even without realtime delivery',async()=>{
 render(bell());
 await screen.findByRole('button',{name:'Notifications, 1 unread'});
 mocks.load.mockResolvedValueOnce({data:[notification,{...notification,id:'new'}],error:null});
 fireEvent.focus(window);
 expect(await screen.findByRole('button',{name:'Notifications, 2 unread'})).toBeVisible();
});
