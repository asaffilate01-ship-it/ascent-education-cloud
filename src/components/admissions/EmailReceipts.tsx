import { useEffect, useState } from 'react';
import { MailCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { db } from '@/lib/db';
import RecruitmentVerification from '@/components/auth/RecruitmentVerification';

type Receipt = {
  reference: string;
  received: string;
  staff_accepted: boolean;
  family_accepted: boolean;
};
type Props = { centre: string; find: (reference: string) => void };
function valid(r: Receipt) {
  return (
    r &&
    typeof r.reference === 'string' &&
    /^[a-f0-9-]{36}$/i.test(r.reference) &&
    Number.isFinite(Date.parse(r.received)) &&
    typeof r.staff_accepted === 'boolean' &&
    typeof r.family_accepted === 'boolean'
  );
}
export default function EmailReceipts({ centre, find }: Props) {
  const [open, expand] = useState(false);
  return (
    <section className="mb-4 rounded-2xl border bg-card px-4">
      <button
        className="flex min-h-14 w-full items-center gap-3 text-left font-semibold"
        type="button"
        aria-expanded={open}
        onClick={() => expand(!open)}
      >
        <MailCheck className="size-5 text-primary" aria-hidden />
        Enquiry emails
        <span className="ml-auto text-sm text-primary">
          {open ? 'Close' : 'Check status'}
        </span>
      </button>
      {open && (
        <RecruitmentVerification admissions>
          <ReceiptList
            key={centre}
            centre={centre}
            find={(id) => {
              expand(false);
              find(id);
            }}
          />
        </RecruitmentVerification>
      )}
    </section>
  );
}
export function ReceiptList({ centre, find }: Props) {
  const [pending, filter] = useState(false),
    [offset, page] = useState(0),
    [tick, refresh] = useState(0);
  const [rows, show] = useState<Receipt[] | null>(null),
    [error, fail] = useState(false);
  useEffect(() => {
    let active = true;
    show(null);
    fail(false);
    async function load() {
      try {
        const { data, error } = await db.rpc('admissions_email_status', {
          p_centre: centre,
          p_pending: pending,
          p_offset: offset,
        });
        if (error || !Array.isArray(data) || !data.every(valid)) throw Error();
        if (active) show(data);
      } catch {
        if (active) fail(true);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [centre, pending, offset, tick]);
  return (
    <div className="space-y-3 border-t py-4 text-sm">
      <p>
        Accepted means the email provider has taken the message for delivery.
        Inbox arrival is not confirmed.
      </p>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="flex min-h-11 items-center gap-2">
          <input
            type="checkbox"
            className="size-5"
            checked={pending}
            onChange={(e) => {
              page(0);
              filter(e.target.checked);
            }}
          />
          Only unconfirmed emails
        </label>
        <Button variant="outline" onClick={() => refresh(tick + 1)}>
          Refresh email status
        </Button>
      </div>
      {error ? (
        <p role="alert">
          Email status unavailable. Check your approved centre account and
          two-factor verification.
        </p>
      ) : !rows ? (
        <p role="status">Checking email receipts…</p>
      ) : !rows.length ? (
        <p role="status">No matching receipts.</p>
      ) : (
        <ul className="divide-y">
          {rows.slice(0, 20).map((r) => (
            <li
              key={r.reference}
              className="grid items-center gap-2 py-3 md:grid-cols-[2fr_1fr_1fr_auto]"
            >
              <div className="min-w-0">
                <time dateTime={r.received}>
                  {new Date(r.received).toLocaleString('en-GB', {
                    timeZone: 'Asia/Karachi',
                  })}{' '}
                  PKT
                </time>
                <p className="break-all font-mono text-xs text-muted-foreground">
                  {r.reference}
                </p>
              </div>
              <span className={r.staff_accepted ? '' : 'font-semibold'}>
                Admissions · {r.staff_accepted ? 'Accepted' : 'Unconfirmed'}
              </span>
              <span className={r.family_accepted ? '' : 'font-semibold'}>
                Family · {r.family_accepted ? 'Accepted' : 'Unconfirmed'}
              </span>
              <Button variant="outline" onClick={() => find(r.reference)}>
                Find enquiry
              </Button>
            </li>
          ))}
        </ul>
      )}
      <div className="flex gap-2">
        {offset > 0 && (
          <Button variant="outline" onClick={() => page(offset - 20)}>
            Newer
          </Button>
        )}
        {rows && rows.length > 20 && (
          <Button variant="outline" onClick={() => page(offset + 20)}>
            Older
          </Button>
        )}
      </div>
    </div>
  );
}
