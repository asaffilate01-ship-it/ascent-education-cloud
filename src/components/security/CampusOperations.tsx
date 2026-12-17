import CampusPlan from './CampusPlan';
import { useEffect, useRef, useState } from 'react';
import { db } from '@/lib/db';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { siteId } from '@/lib/siteOperations';
const screens = Array.from({ length: 9 }, (_, i) => 'screen-' + (i + 1));
const names: Record<string, string> = {
  ptcl: 'PTCL · 100 Mbps',
  stormfiber: 'StormFiber · 100 Mbps',
  switch: 'Core switch', 'lab-switch': 'Lab switch',
  network: 'Network health only',
  floor: 'Paper trading tutor',
};
const label = (key: string) =>
  names[key] ??
  key.replace('screen-', 'Screen ').replace('ap-', 'Access point ');
const date = (s: string) =>
  new Date(s).toLocaleString('en-GB', {
    timeZone: 'Asia/Karachi',
    dateStyle: 'short',
    timeStyle: 'short',
  });
const select = 'block w-full min-h-11 bg-background rounded border px-3 mt-1';
type Overview = {
  tenant: string;
  links: { asset: string; status: string; observed: string }[];
  delegates?: {
    person: string;
    email: string;
    capability: string;
    expires: string;
  }[];
  sessions?: {
    account: string;
    vlan: number;
    started: string;
    deadline: string;
    stopped: string | null;
  }[];
  events?: {
    profile: string;
    resource: string;
    actor: string;
    subject: string;
    changed_at: string;
    until_at: string;
  }[];
  notices?: { screen: string; message: string; expires: string }[];
};
function valid(x: Overview, tenant: string, owner: boolean) {
  return (
    x?.tenant === tenant &&
    Array.isArray(x.links) &&
    x.links.every(
      (l) =>
        typeof l?.asset === 'string' &&
        ['online', 'offline', 'unknown', 'stale'].includes(l.status) &&
        Number.isFinite(Date.parse(l.observed)),
    ) &&
    (!owner ||
      (Array.isArray(x.events) &&
        Array.isArray(x.notices) &&
        Array.isArray(x.sessions) &&
        Array.isArray(x.delegates) &&
        x.delegates.every(
          (d) => siteId(d?.person) && typeof d.capability === 'string',
        )))
  );
}
export default function CampusOperations({
  tenant,
  owner = false,
  onPrepared,
}: {
  tenant: string;
  owner?: boolean;
  onPrepared?: () => void;
}) {
  const [data, set] = useState<Overview | null>(null),
    [error, fail] = useState(''),
    [receipt, say] = useState(''),
    [revision, refresh] = useState(0);
  const [scope, choose] = useState('network'),
    [email, address] = useState(''),
    [screen, target] = useState('all'),
    [message, write] = useState('');
  const [busy, pending] = useState(false),
    lock = useRef(false);
  useEffect(() => {
    let live = true;
    set(null);
    fail('');
    async function read() {
      try {
        const r = await db.rpc('campus_overview', { p_tenant: tenant });
        if (r.error || !valid(r.data, tenant, owner)) throw Error();
        if (live) set(r.data);
      } catch {
        if (live) {
          set(null);
          fail(
            'Cannot verify network access. Check your assignment and MFA session.',
          );
        }
      }
    }
    void read();
    return () => {
      live = false;
    };
  }, [tenant, owner, revision]);
  async function save(action: string, key: string, value: string) {
    if (!data || !owner || lock.current) return;
    if (
      !window.confirm(
        (
          {
            grant: 'Assign ' + label(key) + ' to ' + value + ' for 30 days?',
            revoke:
              'Remove ' +
              label(key) +
              ' access for ' +
              (data.delegates?.find((x) => x.person === value)?.email ||
                value) +
              '?',
            prepare:
              'Add missing DVR 1 channels as disabled cameras? Check existing references first.',
            post:
              'Display this message on ' +
              (key === 'all' ? 'all nine screens' : label(key)) +
              ' for 15 minutes? It will replace any current notice.',
            clear: 'Clear the notice on ' + label(key) + '?',
          } as Record<string, string>
        )[action],
      )
    )
      return;
    lock.current = true;
    pending(true);
    say('');
    fail('');
    try {
      const r = await db.rpc('campus_manage', {
        p_tenant: tenant,
        p_action: action,
        p_scope: key,
        p_value: value,
      });
      if (r.error || r.data?.tenant !== tenant || r.data?.action !== action)
        throw Error();
      if (action === 'prepare') {
        say(r.data.created + ' disabled camera records added.');
        onPrepared?.();
      } else say('Change saved for ' + label(key) + '.');
      if (action === 'post') write('');
      if (action === 'grant') address('');
      refresh((n) => n + 1);
    } catch {
      fail(
        'Change unconfirmed. Refresh before retrying. Check centre membership and permissions.',
      );
    } finally {
      lock.current = false;
      pending(false);
    }
  }
  const assets = [
    ...new Set([
      'stormfiber',
      'ptcl',
      'switch',
      'lab-switch',
      'ap-1',
      'ap-2',
      'ap-3',
      'ap-4',
      ...(data?.links.map((x) => x.asset) ?? []),
    ]),
  ];
  return (
    <section className="mb-5 space-y-4 rounded-xl border bg-card p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xl font-bold">Network health</h2>
        <Button
          variant="outline"
          disabled={busy}
          onClick={() => refresh((n) => n + 1)}
        >
          Refresh status
        </Button>
      </div>
      <p className="text-sm text-muted-foreground">
        Last reported state at refresh · Pakistan time. Speeds are package
        limits.
      </p>
      {error && <p role="alert">{error}</p>}
      {receipt && <p role="status">{receipt}</p>}
      {!data && !error && <p role="status">Verifying access…</p>}
      {data && (
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {assets.map((a) => {
            const l = data.links.find((x) => x.asset === a);
            return (
              <div key={a} className="rounded-lg border p-3">
                <strong>{label(a)}</strong>
                <p className="mt-1 text-sm">
                  {l ? l.status + ' · ' + date(l.observed) : 'No report'}
                </p>
              </div>
            );
          })}
        </div>
      )}
      {owner && data && (
        <>
          <CampusPlan key={tenant} />
          <details>
            <summary className="cursor-pointer py-3 font-bold">
              Equipment and staff permissions
            </summary>
            <form
              className="grid items-end gap-3 sm:grid-cols-2"
              onSubmit={(e) => {
                e.preventDefault();
                void save('grant', scope, email.trim());
              }}
            >
              <label>
                Staff email
                <Input
                  type="email"
                  required
                  disabled={busy}
                  value={email}
                  onChange={(e) => address(e.target.value)}
                  placeholder="ID@unipathway.pk"
                />
              </label>
              <label>
                Permission
                <select
                  className={select}
                  disabled={busy}
                  value={scope}
                  onChange={(e) => choose(e.target.value)}
                >
                  {['network', 'floor', ...screens].map((k) => (
                    <option value={k} key={k}>
                      {label(k)}
                    </option>
                  ))}
                </select>
              </label>
              <Button disabled={busy}>Assign for 30 days</Button>
            </form>
            {data.delegates?.map((d) => (
              <div
                className="flex flex-wrap justify-between gap-2 border-b py-3"
                key={d.person + d.capability}
              >
                <span className="min-w-0 break-words">
                  {d.email || d.person} · {label(d.capability)} · until{' '}
                  {date(d.expires)}
                </span>
                <Button
                  variant="outline"
                  disabled={busy}
                  onClick={() => void save('revoke', d.capability, d.person)}
                >
                  Revoke
                </Button>
              </div>
            ))}
            <p className="my-3 text-sm">
              One Hikvision DVR · 16 inputs. Match each channel to its location
              before enabling it below. Check for duplicate cameras under other
              references.
            </p>
            <Button
              variant="outline"
              disabled={busy}
              onClick={() => void save('prepare', 'dvr', '16')}
            >
              Prepare 16 channels
            </Button>
          </details>
          <details>
            <summary className="cursor-pointer py-3 font-bold">
              Classroom announcements
            </summary>
            <p className="mb-3 text-sm">
              Visible on connected teaching boards for 15 minutes. Keep names
              and private details out. Delivery is not guaranteed.
            </p>
            <label>
              Destination
              <select
                className={select}
                value={screen}
                disabled={busy}
                onChange={(e) => target(e.target.value)}
              >
                {['all', ...screens].map((k) => (
                  <option key={k} value={k}>
                    {k === 'all' ? 'All nine screens' : label(k)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Message
              <textarea
                className={select}
                maxLength={240}
                disabled={busy}
                value={message}
                onChange={(e) => write(e.target.value)}
              />
            </label>
            <Button
              className="mt-3"
              disabled={busy || !message.trim()}
              onClick={() => void save('post', screen, message.trim())}
            >
              Post notice
            </Button>
            {data.notices?.map((n) => (
              <div
                key={n.screen}
                className="flex flex-wrap justify-between gap-2 border-b py-3"
              >
                <span className="min-w-0 break-words">
                  {label(n.screen)} · {n.message} · until {date(n.expires)}
                </span>
                <Button
                  variant="outline"
                  disabled={busy}
                  onClick={() => void save('clear', n.screen, '')}
                >
                  Clear
                </Button>
              </div>
            ))}
          </details>
          <details>
            <summary className="cursor-pointer py-3 font-bold">
              Recent Wi-Fi admissions
            </summary>
            <p className="text-sm">
              Last 100 authorisations. A reservation does not confirm a device
              is still online.
            </p>
            {!data.sessions?.length && <p>No admissions recorded.</p>}
            {data.sessions?.map((r, i) => (
              <p key={i} className="break-words border-b py-2 text-sm">
                {date(r.started)} · {r.account} · VLAN {r.vlan} ·{' '}
                {r.stopped
                  ? 'Stopped ' + date(r.stopped)
                  : 'Deadline ' + date(r.deadline)}
              </p>
            ))}
          </details>
          <details>
            <summary className="cursor-pointer py-3 font-bold">
              Permission and equipment history
            </summary>
            {!data.events?.length && <p>No changes recorded.</p>}
            {data.events?.map((r, i) => (
              <p className="break-words border-b py-2 text-sm" key={i}>
                {date(r.changed_at)} · {r.actor || 'Former account'} ·{' '}
                {r.profile} · {label(r.resource)} · {r.subject} ·{' '}
                {Date.parse(r.until_at) > Date.parse(r.changed_at)
                  ? 'until ' + date(r.until_at)
                  : 'changed'}
              </p>
            ))}
          </details>
        </>
      )}
    </section>
  );
}
