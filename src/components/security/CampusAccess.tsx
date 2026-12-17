import GuestPass from './GuestPass';
import { useEffect, useState, useRef } from 'react';
import { db } from '@/lib/db';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { siteId } from '@/lib/siteOperations';

type Permission = {
  person: string;
  email: string | null;
  resource: string;
  profile: string;
  until_at: string;
};
type Camera = {
  id: string;
  name: string;
  enabled: boolean;
  security_live: boolean;
};
export default function CampusAccess({
  tenant,
  cameras,
}: {
  tenant: string;
  cameras: Camera[];
}) {
  const [rows, setRows] = useState<Permission[] | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [profile, setProfile] = useState('student');
  const [device, setDevice] = useState('');
  const [email, setEmail] = useState('');
  const [revision, reload] = useState(0);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const guard = profile === 'guard';
  const available = cameras.filter((c) => c.enabled && c.security_live);
  useEffect(() => {
    let active = true;
    setRows(null);
    setError('');
    async function load() {
      try {
        const { data, error } = await db.rpc('campus_control', {
          p_tenant: tenant,
          p_action: 'list',
        });
        if (
          error ||
          data?.tenant !== tenant ||
          !Array.isArray(data.entries) ||
          !data.entries.every(
            (r: Permission) =>
              siteId(r?.person) &&
              Number.isFinite(Date.parse(r.until_at)) &&
              (['wifi', 'reception'].includes(r.resource) ||
                siteId(r.resource)),
          )
        )
          throw Error();
        if (active) setRows(data.entries);
      } catch {
        if (active)
          setError(
            'Access list unavailable. Check your owner session and centre permissions.',
          );
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [revision, tenant]);
  async function save(row?: Permission) {
    if (lock.current || !rows) return;
    const action = row ? 'revoke' : 'grant';
    const camera = row
      ? ['wifi', 'reception'].includes(row.resource)
        ? null
        : row.resource
      : guard
        ? device
        : null;
    if (
      row &&
      !window.confirm(
        'Revoke ' +
          row.profile +
          ' access for ' +
          (row.email || row.person) +
          '?',
      )
    )
      return;
    lock.current = true;
    setBusy(true);
    setNotice('');
    setError('');
    try {
      const { data, error } = await db.rpc('campus_control', {
        p_tenant: tenant,
        p_action: action,
        p_profile: row?.profile ?? profile,
        p_email: row ? null : email.trim(),
        p_person: row?.person ?? null,
        p_camera: camera,
        p_hours: row ? null : guard ? 8 : 720,
      });
      if (
        error ||
        data?.tenant !== tenant ||
        data.action !== action ||
        !siteId(data.person) ||
        (row && row.person !== data.person)
      )
        throw Error();
      setNotice(
        row
          ? 'Permission removed. Existing sessions may continue until expiry.'
          : 'Permission saved. Device connectivity is checked separately.',
      );
      setEmail('');
      setRows(null);
      reload((v) => v + 1);
    } catch {
      setError(
        'Change unconfirmed. Refresh and verify the account, role and camera before retrying.',
      );
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <section className="mb-6 space-y-4 rounded-xl border bg-card p-4 sm:p-6">
      <div>
        <h2 className="text-xl font-bold">Campus access</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Wi-Fi permissions last 30 days for up to two simultaneous connections.
          Guard shifts last eight hours. Only the owner can review recordings.
        </p>
      </div>
      <GuestPass tenant={tenant} />
      <form
        className="grid gap-3 lg:grid-cols-2"
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <label>
          Institutional account
          <Input
            type="email"
            className="mt-1 min-h-11"
            required
            value={email}
            disabled={busy}
            placeholder="ID@unipathway.pk"
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>
        <label>
          Access
          <select
            className="mt-1 block min-h-11 w-full rounded border bg-background px-3"
            disabled={busy}
            value={profile}
            onChange={(e) => setProfile(e.target.value)}
          >
            <option value="reception">Reception · issue guest passes</option>
            <option value="student">Student Wi-Fi</option>
            <option value="staff">Staff Wi-Fi</option>
            <option value="admin">Director Wi-Fi</option>
            <option value="guard">Guard · live video only</option>
          </select>
        </label>
        {guard && (
          <label>
            Assigned camera
            <select
              required
              disabled={busy}
              className="mt-1 block min-h-11 w-full rounded border bg-background px-3"
              value={device}
              onChange={(e) => setDevice(e.target.value)}
            >
              <option value="">Choose an enabled camera</option>
              {available.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
        )}
        <Button
          className="min-h-11 self-end"
          disabled={
            busy || !rows || (guard && !available.some((c) => c.id === device))
          }
        >
          {guard ? 'Assign for 8 hours' : 'Allow for 30 days'}
        </Button>
      </form>
      <p className="text-sm">
        Guest Wi-Fi uses the local 90-minute portal. This list shows saved
        permissions. It cannot confirm active connections.
      </p>
      {notice && <p role="status">{notice}</p>}
      {error && <p role="alert">{error}</p>}
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-bold">Saved permissions</h3>
        <Button
          className="min-h-11"
          variant="outline"
          disabled={busy}
          onClick={() => reload((v) => v + 1)}
        >
          Refresh
        </Button>
      </div>
      {!rows && !error && <p role="status">Checking permissions…</p>}
      {rows?.length === 0 && <p>No current permissions.</p>}
      {rows?.map((r) => (
        <div
          key={r.person + r.resource}
          className="flex flex-wrap items-center justify-between gap-3 border-t pt-3"
        >
          <div className="min-w-0 break-words">
            <strong>{r.email || r.person}</strong>
            <p>
              {r.profile} ·{' '}
              {r.resource === 'reception'
                ? 'Guest issuer'
                : r.resource === 'wifi'
                  ? 'Wi-Fi'
                  : cameras.find((c) => c.id === r.resource)?.name ||
                    r.resource}
            </p>
            <p className="text-sm">
              Expires{' '}
              {new Date(r.until_at).toLocaleString('en-GB', {
                timeZone: 'Asia/Karachi',
              })}{' '}
              PKT
            </p>
          </div>
          <Button
            className="min-h-11"
            variant="outline"
            disabled={busy}
            onClick={() => void save(r)}
          >
            Revoke
          </Button>
        </div>
      ))}
    </section>
  );
}
