import { useEffect, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { SITE_OPERATIONS_ENABLED } from '@/lib/siteOperations';
import { db } from '@/lib/db';
import TouchBoard from './TouchBoard';
export default function AssignedBoard() {
  const { user } = useAuth();
  if (!SITE_OPERATIONS_ENABLED) return <p>Assigned boards are awaiting campus activation.</p>;
  if (!user?.tenantId)
    return <p>Select your assigned centre to use a teaching board.</p>;
  return (
    <Room
      key={[user.id, user.tenantId, user.role].join(':')}
      tenant={user.tenantId}
    />
  );
}
function Room({ tenant }: { tenant: string }) {
  const [room, select] = useState('');
  const [state, set] = useState<{ notice: string } | null>(null);
  const [error, fail] = useState(false);
  useEffect(() => {
    if (!room) return;
    let active = true,
      timeout: number;
    async function poll() {
      try {
        const read = await db
          .rpc('campus_screen', { p_tenant: tenant, p_screen: room })
          .abortSignal(AbortSignal.timeout(8000));
        if (
          read.error ||
          read.data?.screen !== room ||
          read.data.tenant !== tenant
        )
          throw Error();
        const n = read.data.notice;
        if (active) {
          set({
            notice:
              n &&
              typeof n.text === 'string' &&
              Date.parse(n.expires) > Date.now()
                ? n.text
                : '',
          });
          fail(false);
        }
      } catch {
        if (active) {
          set(null);
          fail(true);
        }
      }
      if (active) timeout = window.setTimeout(poll, 15000);
    }
    void poll();
    return () => {
      active = false;
      clearTimeout(timeout);
    };
  }, [room, tenant]);
  return (
    <div className="space-y-3">
      <label>
        Assigned teaching screen
        <select
          className="ml-2 min-h-11 rounded border bg-background px-3"
          value={room}
          onChange={(e) => {
            select(e.target.value);
            set(null);
            fail(false);
          }}
        >
          <option value="">Choose a screen</option>
          {Array.from({ length: 9 }, (_, i) => (
            <option key={i} value={'screen-' + (i + 1)}>
              Screen {i + 1}
            </option>
          ))}
        </select>
      </label>
      {room &&
        !state &&
        (error ? (
          <p role="alert">
            Screen access unavailable. Rechecking assignment and connection…
          </p>
        ) : (
          <p role="status">Checking assignment…</p>
        ))}
      {state && <TouchBoard key={room} notice={state.notice} />}
    </div>
  );
}
