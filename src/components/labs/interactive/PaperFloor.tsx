import { useEffect, useRef, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { db } from '@/lib/db';
import { SITE_OPERATIONS_ENABLED, siteId } from '@/lib/siteOperations';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

type Room = {
  id: string;
  task: string;
  deadline: string;
  seats: {
    person: string;
    name: string;
    status: string;
    response: string | null;
    recent: boolean;
  }[];
};
export default function PaperFloor({ tutor = false }: { tutor?: boolean }) {
  const { user } = useAuth();
  if (
    !SITE_OPERATIONS_ENABLED ||
    !user?.tenantId ||
    !user.roles?.includes(user.role)
  )
    return null;
  return (
    <Floor
      key={[user.id, user.role, user.tenantId].join(':')}
      tenant={user.tenantId}
      person={user.id}
      tutor={tutor}
    />
  );
}
function Floor({
  tenant,
  tutor,
  person,
}: {
  tenant: string;
  tutor: boolean;
  person: string;
}) {
  const [rooms, set] = useState<Room[]>([]),
    [error, fail] = useState(''),
    [busy, wait] = useState(false),
    [notice, say] = useState(''),
    [loaded, ready] = useState(false);
  const [draft, write] = useState<Record<string, string>>({});
  const lock = useRef(false),
    live = useRef(false),
    current = useRef(''),
    pending = useRef(0);
  async function send(action: string, room?: string, value?: string) {
    if (lock.current) return;
    const auto = action === 'heartbeat' || action === 'list';
    if (auto && pending.current) return;
    if (!auto) {
      wait(true);
      lock.current = true;
      say('');
    }
    const seq = ++pending.current;
    try {
      const r = await db
        .rpc('campus_floor', {
          p_tenant: tenant,
          p_as: tutor ? 'tutor' : 'student',
          p_action: action,
          p_room: room ?? null,
          p_value: value ?? null,
        })
        .abortSignal(AbortSignal.timeout(9000));
      if (!live.current || pending.current !== seq) return;
      if (
        r.error ||
        r.data?.tenant !== tenant ||
        r.data.action !== action ||
        (room && r.data.room !== room) ||
        !Array.isArray(r.data.rooms) ||
        !r.data.rooms.every(
          (x: Room) =>
            siteId(x?.id) &&
            typeof x.task === 'string' &&
            Array.isArray(x.seats) &&
            x.seats.every(
              (s) => siteId(s?.person) && (tutor || s.person === person),
            ),
        )
      )
        throw Error();
      if (!tutor && action === 'working') current.current = room || '';
      if (
        action === 'left' ||
        !r.data.rooms.some((x: Room) => x.id === current.current)
      )
        current.current = '';
      set(r.data.rooms);
      ready(true);
      fail('');
      if (!auto) {
        say(
          (
            {
              open: 'Room opened.',
              invite: 'Learner invited.',
              remove: 'Seat removed.',
              working: 'Joined and sharing activity status.',
              help: 'Help requested.',
              submitted: 'Answer received.',
              left: 'Left room.',
              end: 'Room closed.',
            } as Record<string, string>
          )[action],
        );
        if (['open', 'invite', 'submitted'].includes(action))
          write((old) => ({ ...old, [room || 'new']: '' }));
      }
    } catch {
      if (live.current && seq === pending.current) {
        set([]);
        ready(false);
        current.current = '';
        fail(
          'Unable to confirm the room or action. Check your assignment and refresh before retrying.',
        );
      }
    } finally {
      if (seq === pending.current) {
        pending.current = 0;
        lock.current = false;
        wait(false);
      }
    }
  }
  useEffect(() => {
    live.current = true;
    const poll = () => {
      if (document.visibilityState === 'visible')
        void send(
          current.current ? 'heartbeat' : 'list',
          current.current || undefined,
        );
    };
    poll();
    const timer = setInterval(poll, 20000);
    return () => {
      live.current = false;
      clearInterval(timer);
    };
    // Remounted on each account, tenant or role change. Polling reads mutable refs only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <details
      className="mb-5 rounded-xl border bg-card p-4"
      onToggle={(e) => {
        if (e.currentTarget.open) void send('list');
      }}
    >
      <summary className="cursor-pointer py-2 font-bold">
        Virtual trading floor · paper practice
      </summary>
      <p className="my-3 text-sm">
        Invitation only. The tutor sees names, recent check-ins, help requests
        and submitted explanations. No screen or camera capture. Use the
        exercises below or a tutor-provided scenario. No real orders.
      </p>
      <Button
        variant="outline"
        disabled={busy}
        onClick={() => void send('list')}
      >
        Refresh rooms
      </Button>
      {error && <p role="alert">{error}</p>}
      {notice && <p role="status">{notice}</p>}
      {loaded &&
        !rooms.length &&
        (tutor ? (
          <form
            className="mt-3 space-y-2"
            onSubmit={(e) => {
              e.preventDefault();
              void send('open', undefined, draft.new);
            }}
          >
            <label>
              Simulation brief
              <Input
                required
                minLength={5}
                maxLength={240}
                disabled={busy}
                value={draft.new || ''}
                onChange={(e) => write({ ...draft, new: e.target.value })}
              />
            </label>
            <Button disabled={busy}>Open for three hours</Button>
          </form>
        ) : (
          <p className="mt-2">
            No open invitations. Your individual practice remains available.
          </p>
        ))}
      {rooms.map((r) => {
        const joined = current.current === r.id;
        return (
          <div key={r.id} className="mt-4 space-y-3 break-words border-t pt-3">
            <h3 className="font-semibold">{r.task}</h3>
            <p className="text-sm">
              Closes at{' '}
              {new Date(r.deadline).toLocaleTimeString('en-GB', {
                timeZone: 'Asia/Karachi',
              })}{' '}
              PKT
            </p>
            {tutor ? (
              <>
                <form
                  className="flex flex-wrap items-end gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    void send('invite', r.id, draft[r.id]);
                  }}
                >
                  <label className="min-w-0 flex-1">
                    Enrolled learner email
                    <Input
                      type="email"
                      disabled={busy}
                      required
                      value={draft[r.id] || ''}
                      onChange={(e) =>
                        write({ ...draft, [r.id]: e.target.value })
                      }
                    />
                  </label>
                  <Button disabled={busy}>Invite</Button>
                </form>
                {r.seats.map((s) => (
                  <div className="rounded border p-3" key={s.person}>
                    <strong>{s.name}</strong> · {s.status} ·{' '}
                    {s.recent
                      ? 'Check-in within 60 seconds'
                      : 'No recent check-in'}
                    <p className="whitespace-pre-wrap">{s.response}</p>
                    <Button
                      variant="outline"
                      disabled={busy}
                      onClick={() => {
                        if (
                          window.confirm(
                            'Remove ' +
                              s.name +
                              ' and erase their room response?',
                          )
                        )
                          void send('remove', r.id, s.person);
                      }}
                    >
                      Remove seat
                    </Button>
                  </div>
                ))}
                <Button
                  disabled={busy}
                  onClick={() => {
                    if (
                      window.confirm(
                        'End the room for everyone? Review responses before closing.',
                      )
                    )
                      void send('end', r.id);
                  }}
                >
                  End room
                </Button>
              </>
            ) : joined ? (
              <>
                <label>
                  Explain your simulated decision
                  <textarea
                    className="block min-h-24 w-full rounded border bg-background p-2"
                    disabled={busy}
                    maxLength={1000}
                    value={draft[r.id] || ''}
                    onChange={(e) =>
                      write({ ...draft, [r.id]: e.target.value })
                    }
                  />
                </label>
                <div className="flex flex-wrap gap-2">
                  <Button
                    disabled={busy || (draft[r.id]?.trim().length || 0) < 5}
                    onClick={() => void send('submitted', r.id, draft[r.id])}
                  >
                    Submit explanation
                  </Button>
                  <Button
                    variant="outline"
                    disabled={busy}
                    onClick={() => void send('help', r.id)}
                  >
                    Ask for help
                  </Button>
                  <Button
                    variant="outline"
                    disabled={busy}
                    onClick={() => void send('left', r.id)}
                  >
                    Leave
                  </Button>
                </div>
                {r.seats[0]?.response && (
                  <p>Last submission · {r.seats[0].response}</p>
                )}
              </>
            ) : (
              <Button
                disabled={busy || !!current.current}
                onClick={() => void send('working', r.id)}
              >
                Join practice
              </Button>
            )}
          </div>
        );
      })}
    </details>
  );
}
