import TrialAgenda from '@/components/school/TrialAgenda';
import { useState, useRef, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { db } from '@/lib/db';
import { routes } from '@/lib/schoolPlanner';
import { Button } from '@/components/ui/button';
import StudyReminder from '@/components/StudyReminder';
import { parseZonedAcademicTimestamp } from '@/lib/academicTime';

type Slot = {
  id: string;
  starts: string;
  tutor: string;
  bio: string;
  available: number;
  mine: boolean;
};
const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
function validTimes(rows: unknown): rows is Slot[] {
  return (
    Array.isArray(rows) &&
    rows.length <= 100 &&
    new Set(rows.map((s) => s?.id)).size === rows.length &&
    rows.every(
      (s) =>
        s &&
        typeof s.id === 'string' &&
        uuid.test(s.id) &&
        parseZonedAcademicTimestamp(s.starts) !== null &&
        typeof s.tutor === 'string' &&
        s.tutor.length <= 70 &&
        typeof s.bio === 'string' &&
        s.bio.length <= 220 &&
        typeof s.mine === 'boolean' &&
        Number.isInteger(s.available) &&
        s.available >= 0 &&
        s.available <= 20,
    )
  );
}
type Props = { track: string; mode: string; staff?: boolean };
export function TrialDesk() {
  const [track, set] = useState(routes[0].slug),
    [mode, delivery] = useState('online');
  return (
    <details className="trial-controls mb-5 rounded-xl border bg-card p-4">
      <summary className="cursor-pointer py-3 font-semibold">
        Manage school trials and tutor introductions
      </summary>
      <div className="mb-4 grid gap-3 sm:grid-cols-2">
        <label>
          Tuition route
          <select
            className="block w-full rounded-lg border bg-background p-3"
            value={track}
            onChange={(e) => set(e.target.value)}
          >
            {routes.map((r) => (
              <option key={r.slug} value={r.slug}>
                {r.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Delivery
          <select
            className="block w-full rounded-lg border bg-background p-3"
            value={mode}
            onChange={(e) => delivery(e.target.value)}
          >
            <option value="online">Online</option>
            <option value="centre">Jhelum centre</option>
          </select>
        </label>
      </div>
      <TrialAgenda staff />
      <TrialTimes track={track} mode={mode} staff />
    </details>
  );
}
export default function TrialTimes(props: Props) {
  const { user } = useAuth();
  const role = user?.role || '';
  const verified =
    !!user?.id && !!user.tenantId && user.roles?.includes(user.role);
  if (
    props.staff &&
    (!verified || !['centre_director', 'admissions_admin'].includes(role))
  )
    return null;
  return (
    <Times
      key={JSON.stringify([
        props.track,
        props.mode,
        user?.id,
        user?.tenantId,
        user?.roles,
        role,
      ])}
      {...props}
      member={!!verified && ['student', 'parent_guardian'].includes(role)}
    />
  );
}
function Times({ track, mode, staff, member }: Props & { member: boolean }) {
  const [slots, set] = useState<Slot[]>([]),
    [status, say] = useState(''),
    [zone, tz] = useState('Asia/Karachi');
  const [busy, wait] = useState(false),
    lock = useRef(false),
    active = useRef(true);
  const [confirm, ask] = useState('');
  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
    };
  }, []);
  async function run(
    action = 'list',
    id?: string,
    values?: Record<string, unknown>,
  ) {
    if (lock.current) return;
    lock.current = true;
    wait(true);
    ask('');
    say('Checking availability…');
    let success = '';
    let changedId: string | undefined;
    try {
      if (action !== 'list') {
        const { data, error } = await db.rpc('school_trial_change', {
          p_action: action,
          p_id: id ?? null,
          ...values,
        });
        if (error || !uuid.test(data) || (id && id !== data)) throw Error();
        changedId = data;
        success = (
          {
            reserve: 'Trial reserved.',
            cancel: 'Reservation cancelled.',
            publish: 'Trial published.',
            withdraw: 'Trial withdrawn.',
          } as Record<string, string>
        )[action];
      }
      if (!active.current) return;
      const { data, error } = await db.rpc('school_trial_times', {
        p_track: track,
        p_delivery: mode,
      });
      if (error || !validTimes(data)) throw Error();
      const future = data.filter((x) => Date.parse(x.starts) > Date.now());
      const changed = future.find(slot=>slot.id===changedId);
      if ((action==='reserve' && !changed?.mine) ||
          (action==='cancel' && changed?.mine) ||
          (action==='withdraw' && changed) ||
          (action==='publish' && !changed)) throw Error();
      if (active.current) {
        set(future);
        say(
          [success, future.length ? '' : 'No future trials are listed.'].join(
            ' ',
          ),
        );
      }
    } catch {
      if (active.current) {
        set([]);
        say(
          success
            ? 'The change was received but the timetable could not be confirmed. Check your bookings with admissions before repeating it.'
            : action === 'list'
              ? 'Availability could not be verified. Use the trial request for staff confirmation.'
              : 'Change unverified. Refresh before trying again or contact admissions.',
        );
      }
    } finally {
      lock.current = false;
      if (active.current) wait(false);
    }
  }
  return (
    <section
      id="trial-times" tabIndex={-1}
      className="scroll-mt-28 space-y-3 rounded-2xl border bg-card p-5 text-sm print:hidden"
    >
      <h2 className="text-xl font-bold">Trial timetable</h2>
      <p>
        30 minutes · {mode === 'centre' ? 'Jhelum centre' : 'Online'} ·{' '}
        {routes.find((r) => r.slug === track)?.name}
      </p>
      {!staff && !member && (
        <p>
          Families can request a lesson above. Verified students and guardians
          can reserve a published place when signed in.
        </p>
      )}
      {staff && (
        <form
          className="grid gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            const data = new FormData(e.currentTarget);
            void run('publish', undefined, {
              p_track: track,
              p_delivery: mode,
              p_starts: data.get('time') + ':00+05:00',
              p_seats: Number(data.get('seats')),
              p_tutor: data.get('tutor'),
              p_bio: data.get('bio'),
            });
          }}
        >
          <label>
            Start in Pakistan time · on the hour or half hour
            <input type="datetime-local" name="time" step="1800" required />
          </label>
          <label>
            Seats
            <input type="number" name="seats" min="1" max="20" required />
          </label>
          <label>
            Public tutor name
            <input name="tutor" minLength={2} maxLength={70} required />
          </label>
          <label>
            Approved tutor introduction
            <input name="bio" minLength={10} maxLength={220} required />
          </label>
          <label>
            <input type="checkbox" required /> I have confirmed tutor consent,
            qualifications, capacity and timetable. These details will be
            public.
          </label>
          <Button disabled={busy}>Publish trial</Button>
        </form>
      )}
      <Button
        type="button"
        disabled={busy}
        variant="outline"
        onClick={() => void run()}
      >
        Check trial times
      </Button>
      <p role="status">{status}</p>
      {slots.length > 0 && (
        <label>
          Show times in
          <select value={zone} onChange={(e) => tz(e.target.value)}>
            {['Asia/Karachi', 'Europe/London', 'Asia/Dubai', 'Asia/Riyadh'].map(
              (z) => (
                <option key={z}>{z}</option>
              ),
            )}
          </select>
        </label>
      )}
      {slots.map((s) => {
        const when = new Intl.DateTimeFormat('en-GB', {
          dateStyle: 'medium',
          timeStyle: 'short',
          timeZone: zone,
        }).format(new Date(s.starts));
        const action = staff ? 'withdraw' : s.mine ? 'cancel' : 'reserve';
        return (
          <article
            key={s.id}
            className="space-y-2 border-t py-4 [overflow-wrap:anywhere]"
          >
            <strong>
              {when} · {s.tutor}
            </strong>
            <p>{s.bio}</p>
            <p>{s.mine ? 'Your reservation' : s.available + ' places left'}</p>
            {s.mine && (
              <StudyReminder
                kind="class"
                start={s.starts}
                end={new Date(Date.parse(s.starts) + 1800000).toISOString()}
              />
            )}
            {(staff || member) &&
              (s.available || s.mine || staff ? (
                confirm === s.id ? (
                  <div className="flex flex-wrap gap-2">
                    <p className="w-full font-medium">{action==='reserve'?'Reserve one place':action==='cancel'?'Cancel this reservation':'Withdraw this trial'} · {when} ({zone}) · {mode==='centre'?'Jhelum centre':'Online'}</p>
                    <Button
                      disabled={busy}
                      onClick={() => void run(action, s.id)}
                    >
                      Confirm {action}
                    </Button>
                    <Button variant="outline" onClick={() => ask('')}>
                      Go back
                    </Button>
                  </div>
                ) : (
                  <Button
                    variant="outline"
                    disabled={busy}
                    onClick={() => ask(s.id)}
                  >
                    {staff
                      ? 'Withdraw empty trial'
                      : s.mine
                        ? 'Cancel reservation'
                        : 'Reserve one place'}
                  </Button>
                )
              ) : (
                <p>Session full</p>
              ))}
          </article>
        );
      })}
    </section>
  );
}
