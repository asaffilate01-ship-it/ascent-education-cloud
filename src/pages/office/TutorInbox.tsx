import TutorWindowCheck from './TutorWindowCheck';
import CandidateNotes from './CandidateNotes';
import { Link } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useRef, useState } from 'react';
import { db } from '@/lib/db';
import { Button } from '@/components/ui/button';
import { TutorSummary } from '@/components/enquiry/TutorSummary';
import {
  modes, slots, subjects, readTutor,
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
function whatsappNumber(value:string){
  const raw=value.replace(/[ ()-]/g,'')
  const digits=/^03[0-9]{9}$/.test(raw)?'92'+raw.slice(1):/^92[0-9]{10}$/.test(raw)?raw:raw.replace(/^(?:[+]|00)/,'')
  return (/^(?:[+]|00|03|92)/.test(raw)&&/^[1-9][0-9]{7,14}$/.test(digits))?digits:''
}
const states = ['New', 'Reviewing', 'Contacted', 'Closed'];
const control =
  'mt-1 block w-full rounded-lg border bg-background px-3 min-h-11';
function Matching({
  criteria,
  item,
  save,
}: {
  criteria: Record<string,string>;
  item: Application;
  save: (p: Proposal) => void;
}) {
  const { form: a, proposal: p } = item;
  const exact = (key:string,field:string) => (a[field] as string[]).find(x=>x.toLowerCase()===criteria[key]?.trim().toLowerCase()) ?? '';
  const [selection, choose] = useState({
    subject: p?.subject ?? exact('subject','subjects'),
    skill: p?.skill ?? exact('skill','skills'),
    mode: p?.mode ?? exact('mode','modes'),
    slot: p?.slot ?? exact('slot','slots'),
  });
  const selectors = {
    subject: 'subjects',
    skill: 'skills',
    mode: 'modes',
    slot: 'slots',
  } as const;
  const m = tutorMatch(a),
    [unit, change] = useState<keyof typeof rates>(p?.unit ?? (criteria.unit==='professional'||criteria.unit==='remote'?criteria.unit:'tuition')),
    [low, min] = useState(p?.low ?? criteria.min ?? ''),
    [high, max] = useState(p?.high ?? criteria.max ?? '');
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
      <TutorWindowCheck key={item.id} form={a}/>
      <h4 className="font-bold">Proposed teaching allocation</h4>
      {!p&&Object.entries(criteria).some(([k,v])=>k!=='unit'&&k!=='state'&&!!v)&&<p className="rounded-xl bg-card p-3">Exact teaching choices and pay limits from your search are suggested below. Verify availability and the approved band before saving.</p>}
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
  const [criteria, applyCriteria] = useState<Record<string,string>>({});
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
    filters = criteria,
  ) {
    if (pending.current) return;
    pending.current = true;
    set(true);
    fail('');
    show(null);
    if (!id) list(null);
    try {
      const advanced = !id && Object.entries(filters).some(([k,v]) => k !== 'unit' && v);
      const { data, error } = advanced ? await db.rpc('january_tutor_search', {p_offset:start,p_query:q,p_filters:filters}) : await db.rpc('review_tutor_intake', {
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
        applyCriteria(filters);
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
      <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-xl font-bold">Tutor applications</h2><Link className="inline-flex min-h-11 items-center text-sm font-semibold underline" to="/january/tutor">View applicant form</Link></div>
      <p className="text-sm">
        Private CV and application register. Each detailed view is logged.
      </p>
      {error && <p role="alert">{error}</p>}
      {busy ? (
        <p role="status">Checking access…</p>
      ) : item ? (
        <>
          <Button variant="outline" onClick={() => show(null)}>
            Back to results · Page {offset/20+1}
          </Button>
          {rows?.find(r=>r.id===item.id)?.related&&<p role="status" className="rounded-xl border bg-muted p-3">Another application uses this email. Compare both records before contacting the applicant. A shared address alone does not establish identity.</p>}
          <h3 className="font-bold">
            {item.form.name} · {item.reference} · {item.state}
          </h3>
          <Link className="inline-flex min-h-11 items-center text-sm font-semibold text-primary underline underline-offset-4" to="/case-files" state={{caseRecord:{kind:'candidate',record:item.id,title:item.reference}}}>Case file</Link>
          <div className="flex flex-wrap gap-3">
            <Button asChild variant="outline"><a href={'mailto:'+encodeURIComponent(String(item.form.email)).replace('%40','@')}>Email</a></Button>
            <Button asChild variant="outline"><a href={'tel:'+String(item.form.phone).replace(/[^+0-9]/g,'')}>Call</a></Button>
            {whatsappNumber(String(item.form.whatsapp)) ? <Button asChild variant="outline"><a target="_blank" rel="noreferrer" href={'https://wa.me/'+whatsappNumber(String(item.form.whatsapp))}>WhatsApp (new tab)</a></Button> : <span>Confirm the WhatsApp country code first.</span>}
          </div>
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
          <CandidateNotes key={item.id} candidate={item.id} tenant={tenant} form={item.form} />
          <Matching criteria={criteria}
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
              const filters=Object.fromEntries(new FormData(e.currentTarget)) as Record<string,string>
              if(filters.min && filters.max && Number(filters.min)>Number(filters.max)){fail('Maximum pay must be at least the minimum.');return}
              void load(0,query,undefined,'view',undefined,filters);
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
            <details className="w-full" open={Object.entries(criteria).some(([key,v])=>key!=='unit'&&!!v)}>
              <summary className="min-h-11 cursor-pointer font-semibold">Filter by teaching need</summary>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {([['subject','Subject',Object.values(subjects).flat()],['mode','Teaching format',modes],['slot','Availability (PKT)',slots],['state','Status',states]] as const).map(([key,title,values])=>
                <label key={key}>{title}<select className={control} name={key} defaultValue={criteria[key]}><option value="">Any</option>{values.map(v=><option key={v}>{v}</option>)}</select></label>)}
              <label>Skill<input className={control} name="skill" maxLength={80} defaultValue={criteria.skill}/></label>
              <label>Location<input className={control} name="city" maxLength={80} defaultValue={criteria.city}/></label>
              <label>Minimum years teaching<input className={control} name="years" type="number" min="0" max="80" step=".1" defaultValue={criteria.years}/></label>
              <label>Pay basis<select className={control} name="unit" defaultValue={criteria.unit}>{Object.entries(rates).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label>
              {['min','max'].map(key=><label key={key}>{key==='min'?'Minimum':'Maximum'} PKR<input className={control} name={key} type="number" min="1" max="9999999" defaultValue={criteria[key]}/></label>)}
              </div>
              <p className="mt-3 text-sm">A pay limit excludes applicants who left that rate open for discussion.</p>
            </details>
            <Button type="submit">Find applications</Button>
            <Button type="button" variant="outline" onClick={()=>{
              search('');
              void load(0,'',undefined,'view',undefined,{state:'New'});
            }}>Review all new applications</Button>
            <Button type="button" variant="outline" onClick={()=>{search('');void load(0,'',undefined,'view',undefined,{})}}>Clear filters</Button>
          </form>
          {rows && (
            <>
              <p>
                Page {offset / 20 + 1} · {applied || 'All tutor applications'}
              </p>
              <div className="flex flex-wrap gap-2 text-sm" aria-label="Applied filters">{Object.entries(criteria).filter(([key,value])=>value&&(key!=='unit'||criteria.min||criteria.max)).map(([key,value])=><span className="rounded-lg bg-muted px-3 py-2" key={key}>{({slot:'Availability',min:'Minimum PKR',max:'Maximum PKR',years:'Years or more',unit:'Session',city:'Location',state:'Status'} as Record<string,string>)[key]||key} · {key==='unit'?rates[value as keyof typeof rates]:value}</span>)}</div>
              {!rows.length && <p>No matching applications. Try removing a filter or widening the pay range.</p>}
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
