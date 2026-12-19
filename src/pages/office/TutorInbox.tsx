import { Link } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useRef, useState } from 'react';
import { db } from '@/lib/db';
import { Button } from '@/components/ui/button';
import { TutorSummary } from '@/components/enquiry/TutorSummary';
import {
  readTutor,
  rates,
  type TutorForm,
} from '../../../supabase/functions/_shared/tutor-form';
import { compareRate, tutorMatch } from '@/lib/tutorMatching';
type Row = {
  id: string;
  reference: string;
  state: string;
  received: string;
  name: string;
  subjects: string[];
  related: boolean;
  mail_accepted: string | null;
};
type Proposal = {
  subject: string;
  skill: string;
  mode: string;
  slot: string;
  unit: keyof typeof rates;
  low: string;
  high: string;
};
type Application = Pick<Row, 'id' | 'reference' | 'state' | 'received'> & {
  mail_first: string | null;
  mail_accepted: string | null;
  form: TutorForm;
  proposal: Proposal | null;
  revision: number;
};
const states = ['New', 'Reviewing', 'Contacted', 'Closed'];
const control =
  'mt-1 block w-full rounded-lg border bg-background px-3 min-h-11';
function Matching({
  item,
  save,
}: {
  item: Application;
  save: (p: Proposal) => void;
}) {
  const { form: a, proposal: p } = item;
  const [selection, choose] = useState({
    subject: p?.subject ?? '',
    skill: p?.skill ?? '',
    mode: p?.mode ?? '',
    slot: p?.slot ?? '',
  });
  const selectors = {
    subject: 'subjects',
    skill: 'skills',
    mode: 'modes',
    slot: 'slots',
  } as const;
  const m = tutorMatch(a),
    [unit, change] = useState<keyof typeof rates>(p?.unit ?? 'tuition'),
    [low, min] = useState(p?.low ?? ''),
    [high, max] = useState(p?.high ?? '');
  return (
    <section className="space-y-3 rounded-xl border bg-muted/40 p-4 text-sm [overflow-wrap:anywhere]">
      <h3 className="font-bold text-base">Teaching options for review</h3>
      <p>
        CV keyword matches are prompts for discussion. Check the original
        wording, evidence, level and availability before allocating work.
      </p>
      <p>
        <b>Selected subjects mentioned in CV</b> ·{' '}
        {m.mentioned.join(', ') || 'None identified'}
      </p>
      <p>
        <b>Ask about</b> · {m.check.join(', ') || 'No additional subjects'}
      </p>
      <p>
        <b>Skills mentioned</b> · {m.skills.join(', ') || 'Review manually'}
      </p>
      <p>{a.detail}</p>
      <p>
        {a.years} years teaching · {a.industry} years in industry ·{' '}
        {(a.modes as string[]).join(', ')}
      </p>
      {!!m.equipment.length && (
        <p>Confirm remote setup · {m.equipment.join(', ')}</p>
      )}
      <p>
        From {a.start} · up to {a.hours} hours/week · Pakistan time
      </p>
      <ul className="grid gap-2 sm:grid-cols-2">
        {(a.slots as string[]).map((s) => (
          <li key={s}>{s}</li>
        ))}
      </ul>
      <p>{a.restrictions}</p>
      <h4 className="font-bold">Proposed teaching allocation</h4>
      {p && (
        <p className="rounded-lg bg-card p-3">
          Saved for review · {p.subject} · {p.skill} · {p.mode} · {p.slot} ·{' '}
          {rates[p.unit]} · PKR {p.low}–{p.high}
        </p>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        {(Object.keys(selectors) as (keyof typeof selectors)[]).map((k) => (
          <label key={k}>
            Proposed {k}
            <select
              className={control}
              value={selection[k]}
              onChange={(e) => choose({ ...selection, [k]: e.target.value })}
            >
              <option value="">Select {k}</option>
              {(a[selectors[k]] as string[]).map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
        ))}
      </div>
      <h4 className="font-bold">Compare with an approved pay band</h4>
      <p>
        PKR per session. Saving a proposal does not issue an offer or book a
        class.
      </p>
      <label className="block">
        Session
        <select
          className={control}
          value={unit}
          onChange={(e) => {
            change(e.target.value as keyof typeof rates);
            min('');
            max('');
          }}
        >
          {Object.entries(rates).map(([key, label]) => (
            <option key={key} value={key}>
              {label} · {a[key] || 'To discuss'}
            </option>
          ))}
        </select>
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label>
          Minimum
          <input
            className={control}
            inputMode="numeric"
            value={low}
            onChange={(e) => min(e.target.value)}
          />
        </label>
        <label>
          Maximum
          <input
            className={control}
            inputMode="numeric"
            value={high}
            onChange={(e) => max(e.target.value)}
          />
        </label>
      </div>
      <p role="status">{compareRate(a, unit, low, high)}</p>
      {item.state !== 'Closed' && (
        <Button
          disabled={
            !Object.values(selection).every(Boolean) ||
            ![low, high].every((x) => /^[1-9]\d{0,6}$/.test(x)) ||
            +low > +high
          }
          onClick={() => save({ ...selection, unit, low, high })}
        >
          Save proposal
        </Button>
      )}
    </section>
  );
}
export default function TutorInbox({ tenant }: { tenant: string }) {
  const [rows, list] = useState<Row[] | null>(null),
    [offset, page] = useState(0),
    [query, search] = useState(''),
    [applied, filter] = useState(''),
    [item, show] = useState<Application | null>(null),
    [error, fail] = useState(''),
    [busy, set] = useState(false);
  const pending = useRef(false);
  async function retryMail(id: string) {
    if (pending.current) return;
    pending.current = true;
    set(true);
    fail('');
    try {
      const { data, error } = await supabase.functions.invoke(
        'unipathway-tutor-apply',
        { body: { retry_mail: id } },
      );
      if (error || data?.accepted !== true) throw Error();
      const mail_accepted = new Date().toISOString();
      show((old) => (old?.id === id ? { ...old, mail_accepted } : old));
      list(
        (old) =>
          old?.map((r) => (r.id === id ? { ...r, mail_accepted } : r)) ?? null,
      );
    } catch {
      fail(
        'Email unconfirmed. Refresh the record and wait a minute before retrying. The application is saved.',
      );
    } finally {
      pending.current = false;
      set(false);
    }
  }
  async function load(
    start = 0,
    q = query,
    id?: string,
    action = 'view',
    plan?: Proposal,
  ) {
    if (pending.current) return;
    pending.current = true;
    set(true);
    fail('');
    show(null);
    if (!id) list(null);
    try {
      const { data, error } = await db.rpc('review_tutor_intake', {
        p_id: id ?? null,
        p_offset: start,
        p_action: action,
        p_revision: item?.revision ?? null,
        p_query: q,
        p_plan: plan ?? null,
      });
      if (error || data?.tenant !== tenant) throw Error();
      if (id) {
        const form = readTutor(data.form);
        if (
          data.id !== id ||
          !form ||
          !states.includes(data.state) ||
          !Number.isSafeInteger(data.revision) ||
          typeof data.reference !== 'string' ||
          (action === 'propose'
            ? data.revision !== Number(item?.revision) + 1
            : action !== 'view' && data.state !== action)
        )
          throw Error();
        show({ ...data, form });
        list(
          (old) =>
            old?.map((r) => (r.id === id ? { ...r, state: data.state } : r)) ??
            null,
        );
      } else {
        if (
          !Array.isArray(data.items) ||
          data.items.length > 21 ||
          data.items.some(
            (r: Row) =>
              !r ||
              typeof r.id !== 'string' ||
              typeof r.name !== 'string' ||
              typeof r.reference !== 'string' ||
              !states.includes(r.state) ||
              !Array.isArray(r.subjects) ||
              !r.subjects.every((x) => typeof x === 'string'),
          )
        )
          throw Error();
        page(start);
        filter(q);
        list(data.items);
      }
    } catch {
      list(null);
      fail(
        'Unable to verify recruitment access or record. Refresh and check your centre session.',
      );
    } finally {
      pending.current = false;
      set(false);
    }
  }
  return (
    <section className="mb-6 min-w-0 space-y-4 rounded-2xl border bg-card p-5 [overflow-wrap:anywhere]">
      <h2 className="text-xl font-bold">Tutor applications</h2>
      <p className="text-sm">
        Private CV and application register. Each detailed view is logged.
      </p>
      {error && <p role="alert">{error}</p>}
      {busy ? (
        <p role="status">Checking access…</p>
      ) : item ? (
        <>
          <Button variant="outline" onClick={() => show(null)}>
            Back to results
          </Button>
          <h3 className="font-bold">
            {item.form.name} · {item.reference} · {item.state}
          </h3>
          <Link className="inline-flex min-h-11 items-center text-sm font-semibold text-primary underline underline-offset-4" to="/case-files" state={{caseRecord:{kind:'candidate',record:item.id,title:item.reference}}}>Case file</Link>
          <p>
            {item.form.email} · Mobile {item.form.phone} · WhatsApp{' '}
            {item.form.whatsapp}
          </p>
          <div className="space-y-2 rounded-xl bg-muted p-4 text-sm">
            {item.mail_accepted ? (
              'Email accepted by the provider for info@unipathway.pk.'
            ) : item.mail_first &&
              Date.now() - Date.parse(item.mail_first) >= 23 * 3600000 ? (
              'Email unconfirmed. Check the mailbox manually before following up.'
            ) : (
              <>
                <p>
                  Email unconfirmed. Check info@unipathway.pk before retrying.
                </p>
                <Button
                  type="button"
                  disabled={busy}
                  onClick={() => void retryMail(item.id)}
                >
                  Retry recruitment email
                </Button>
              </>
            )}
          </div>
          <Matching
            item={item}
            save={(plan) =>
              void load(offset, applied, item.id, 'propose', plan)
            }
          />
          <TutorSummary a={item.form} />
          <div className="flex flex-wrap gap-2">
            {states.slice(states.indexOf(item.state) + 1).map((next) => (
              <Button
                key={next}
                variant="outline"
                onClick={() => {
                  if (
                    window.confirm(
                      'Mark as ' +
                        next +
                        '? This cannot be reversed here. No message will be sent.',
                    )
                  )
                    void load(offset, applied, item.id, next);
                }}
              >
                Mark {next.toLowerCase()}
              </Button>
            ))}
          </div>
        </>
      ) : (
        <>
          <form
            className="flex flex-wrap items-end gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              void load();
            }}
          >
            <label className="min-w-0 flex-1 text-sm">
              Name, contact, reference, subject, mode or day
              <input
                maxLength={120}
                className={control}
                value={query}
                onChange={(e) => search(e.target.value)}
              />
            </label>
            <Button type="submit">Find applications</Button>
          </form>
          {rows && (
            <>
              <p>
                Page {offset / 20 + 1} · {applied || 'All tutor applications'}
              </p>
              {!rows.length && <p>No matching applications.</p>}
              {rows.slice(0, 20).map((r) => (
                <button
                  className="block w-full rounded-xl border p-3 text-left hover:bg-muted"
                  key={r.id}
                  onClick={() => void load(offset, applied, r.id)}
                >
                  <b>
                    {r.name} · {r.state}
                  </b>
                  <br />
                  {r.subjects.join(', ')}
                  <br />
                  {r.reference} ·{' '}
                  {new Date(r.received).toLocaleDateString('en-GB')}
                  {!r.mail_accepted && ' · Email unconfirmed'}
                  {r.related ? ' · Same email on another record' : ''}
                </button>
              ))}
              <div className="flex gap-3">
                <Button
                  disabled={!offset}
                  onClick={() => void load(offset - 20, applied)}
                >
                  Previous results
                </Button>
                <Button
                  disabled={rows.length <= 20}
                  onClick={() => void load(offset + 20, applied)}
                >
                  More results
                </Button>
              </div>
            </>
          )}
        </>
      )}
    </section>
  );
}
