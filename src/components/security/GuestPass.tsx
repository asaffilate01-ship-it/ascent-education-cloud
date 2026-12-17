import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { db } from '@/lib/db';

export default function GuestPass({ tenant }: { tenant: string }) {
  const [pass, set] = useState<{ login: string; code: string } | null>(null);
  const [error, fail] = useState(false);
  const [busy, pending] = useState(false);
  const lock = useRef(false);
  useEffect(() => {
    if (!pass) return;
    const timeout = setTimeout(() => set(null), 60000);
    return () => clearTimeout(timeout);
  }, [pass]);
  async function issue() {
    if (lock.current) return;
    lock.current = true;
    pending(true);
    fail(false);
    try {
      const { data, error } = await db.rpc('campus_guest', {
        p_tenant: tenant,
      });
      if (
        error ||
        data?.tenant !== tenant ||
        !/^guest-[0-9a-f]{8}@unipathway[.]pk$/.test(data.login) ||
        !/^[0-9a-f]{16}$/.test(data.code)
      )
        throw Error();
      set(data);
    } catch {
      fail(true);
    } finally {
      lock.current = false;
      pending(false);
    }
  }
  return (
    <section className="space-y-2 rounded-xl border p-4">
      <h3 className="font-bold">Guest Wi-Fi</h3>
      <p className="text-sm">
        One device. Sign in within 30 minutes. Access lasts 90 minutes from
        first use. Issue a fresh pass to reconnect after expiry.
      </p>
      {pass ? (
        <>
          <div className="break-all rounded bg-muted p-3 font-mono">
            {pass.login}
            <br />
            {pass.code}
          </div>
          <Button onClick={() => set(null)}>Hide details</Button>
        </>
      ) : (
        <Button disabled={busy} onClick={() => void issue()}>
          Issue guest pass
        </Button>
      )}
      {error && (
        <p role="alert">
          Pass unavailable. Check your permission or hourly limit.
        </p>
      )}
    </section>
  );
}
