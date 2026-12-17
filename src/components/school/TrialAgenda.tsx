import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { db } from '@/lib/db';
import { Button } from '@/components/ui/button';
import { routes } from '@/lib/schoolPlanner';
import { parseZonedAcademicTimestamp } from '@/lib/academicTime';
type Entry = {
  track: string;
  delivery: string;
  tutor: string;
  starts: string;
  holder: string | null;
};
export default function TrialAgenda({ staff = false }: { staff?: boolean }) {
  const [rows, set] = useState<Entry[]>([]);
  const [status, say] = useState('');
  const lock = useRef(false);
  async function load() {
    if (lock.current) return;
    lock.current = true;
    set([]);
    say('Checking your access…');
    try {
      const { data, error } = await db.rpc('school_trial_agenda', {
        p_staff: staff,
      });
      if (
        error ||
        !Array.isArray(data) ||
        data.length > 501 ||
        data.some(
          (s: Entry) =>
            !routes.some((r) => r.slug === s?.track) ||
            !['online', 'centre'].includes(s.delivery) ||
            typeof s.tutor !== 'string' ||
            s.tutor.length > 70 ||
            parseZonedAcademicTimestamp(s.starts) === null ||
            !(s.holder === null || (staff && typeof s.holder === 'string')),
        )
      )
        throw Error();
      set(data.slice(0, 500));
      say(
        data.length > 500
          ? 'Showing the first 500 bookings.'
          : data.length
            ? 'Upcoming trial bookings'
            : 'No upcoming bookings found.',
      );
    } catch {
      say('Bookings could not be verified. Check with admissions.');
    } finally {
      lock.current = false;
    }
  }
  return (
    <details
      onToggle={(e) => {
        if (!e.currentTarget.open) {
          set([]);
          say('');
        }
      }}
      className="my-4 rounded-xl border bg-card p-4 text-sm"
    >
      <summary className="cursor-pointer py-3 font-semibold">
        {staff ? 'Upcoming trial register' : 'My trial bookings'}
      </summary>
      <Button variant="outline" type="button" onClick={() => void load()}>
        Check bookings
      </Button>
      <p className="mt-2" role="status">
        {status}
      </p>
      {rows.map((s, i) => (
        <div key={i} className="mt-2 border-t py-2 [overflow-wrap:anywhere]">
          <strong>
            {routes.find((r) => r.slug === s.track)?.name} · {s.tutor}
          </strong>
          <p>
            {new Date(s.starts).toLocaleString('en-GB', {
              day: 'numeric',
              month: 'short',
              hour: '2-digit',
              minute: '2-digit',
              timeZone: 'Asia/Karachi',
            })}{' '}
            PKT · {s.delivery === 'centre' ? 'Jhelum' : 'Online'}
          </p>
          {staff ? (
            <p>Reserved by {s.holder || 'Account holder'}</p>
          ) : (
            <Link
              className="inline-flex min-h-11 items-center underline"
              to={
                '/tuition/' + s.track + '?mode=' + s.delivery + '#trial-times'
              }
            >
              View or cancel in trial timetable
            </Link>
          )}
        </div>
      ))}
    </details>
  );
}
