import {
  forgetTutorDraft,
  saveTutorDraft,
  readTutorDraft,
} from '@/lib/tutorDraft';
import Seo from '@/components/Seo';
import { TutorSummary } from '@/components/enquiry/TutorSummary';
import { useState, useRef, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Check, ArrowRight, ArrowLeft, ShieldCheck } from 'lucide-react';
import {
  fields,
  emptyForm,
  issue,
  steps,
  subjects,
  days,
  times,
  slots,
} from '../../../supabase/functions/_shared/tutor-form';
import PublicNav from '@/components/PublicNav';
import PublicFooter from '@/components/PublicFooter';
import TurnstileChallenge from '@/components/enquiry/TurnstileChallenge';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import './tutor.css';
const configured = Boolean(import.meta.env.VITE_TURNSTILE_SITE_KEY?.trim());
const headings = [
  'How can we reach you?',
  'What can you teach?',
  'Tell us about your experience',
  'When can you teach?',
  'Your CV and declaration',
  'Check your application',
];
const hints = [
  'Enter your contact details so we can get in touch.',
  'Choose all that apply. Use the details box for specific papers and levels.',
  'Include teaching and industry work. Enter zero or “None” where you are just starting out.',
  'Select every window that works for you. Give exact limits below. These are preferences, not confirmed shifts.',
  'Copy the text from your CV and paste it below. Leave out ID numbers, your home address, date of birth and other people’s contact details.',
  'Review your details and CV, then submit your application.',
];
export default function TutorApply({ guided = false }: { guided?: boolean }) {
  const [a, set] = useState(emptyForm),
    [step, go] = useState(0),
    [errors, show] = useState<Record<string, string>>({}),
    [token, verify] = useState(''),
    [revision, reset] = useState(0),
    [busy, lock] = useState(false),
    [notice, say] = useState(''),
    [receipt, done] = useState('');
  const [pending, promptDraft] = useState(
    () => configured && !!readTutorDraft(),
  );
  const [remember, keep] = useState(false);
  const [storageIssue, warn] = useState('');
  const heading = useRef<HTMLHeadingElement>(null),
    request = useRef(''),
    sending = useRef(false);
  useEffect(() => {
    if (step || receipt) heading.current?.focus();
  }, [step, receipt]);
  const storeDraft = useCallback(
    (id: string) => {
      if (!saveTutorDraft(a, step, id)) {
        keep(false);
        warn(
          'This browser could not save a draft. Keep this page open while you apply.',
        );
      }
    },
    [a, step],
  );
  useEffect(() => {
    if (remember && !receipt && !pending) storeDraft(request.current);
    // Save only when answers or steps change. Never persist a challenge or signed declaration.
  }, [remember, storeDraft, receipt, pending]);
  function removeDraft() {
    keep(false);
    promptDraft(false);
    warn(
      forgetTutorDraft()
        ? ''
        : 'Could not remove the saved copy. Clear site data on this device.',
    );
  }
  function resume() {
    const draft = readTutorDraft();
    promptDraft(false);
    if (!draft) {
      warn('This draft has expired or is unavailable. Please start again.');
      return;
    }
    request.current = draft.request;
    set(draft.answers);
    keep(true);
    move(draft.step);
  }
  function move(i: number) {
    show({});
    say('');
    verify('');
    go(i);
    requestAnimationFrame(() => heading.current?.focus());
  }
  function update(k: string, v: string | string[]) {
    if (k !== 'consent' && k !== 'signature') request.current = '';
    set((old) => ({ ...old, [k]: v }));
    show((old) => ({ ...old, [k]: '' }));
  }
  async function next() {
    if (sending.current) return;
    const bad = fields.filter(
      (f) => (step === 5 || f.step === step) && issue(a, f),
    );
    if (bad.length) {
      go(bad[0].step);
      show(Object.fromEntries(bad.map((f) => [f.key, issue(a, f)])));
      requestAnimationFrame(() =>
        document.getElementById('t-' + bad[0].key)?.focus(),
      );
      return;
    }
    if (step < 5) {
      move(step + 1);
      return;
    }
    if (!configured || !token) return;
    sending.current = true;
    lock(true);
    say('');
    try {
      request.current ||= crypto.randomUUID();
      if (remember) storeDraft(request.current);
      const { data, error } = await supabase.functions.invoke(
        'unipathway-tutor-apply',
        {
          body: {
            application: a,
            request_id: request.current,
            captcha_token: token,
          },
        },
      );
      if (
        error ||
        data?.kind !== 'tutor-v1' ||
        data?.request_id !== request.current ||
        !/^UP-[A-F0-9]{12}$/.test(data?.reference)
      )
        throw Error();
      if (remember) removeDraft();
      done(data.reference);
      set(emptyForm());
    } catch {
      say(
        'We couldn’t confirm receipt. Your answers are still here. Verify again and retry without editing to avoid a duplicate.',
      );
    } finally {
      sending.current = false;
      lock(false);
      verify('');
      reset((n) => n + 1);
    }
  }
  function field(f: (typeof fields)[number]) {
    const { key: k, label, type, options, limit, optional } = f,
      v = a[k],
      id = 't-' + k,
      err = errors[k];
    const props = {
      id,
      'aria-invalid': !!err,
      'aria-describedby': err ? id + '-error' : undefined,
    };
    function chip(x: string, short = x) {
      const values = v as string[],
        selected = values.includes(x);
      return (
        <label key={x} className="tu-chip">
          <input
            type="checkbox"
            aria-label={x}
            checked={selected}
            onChange={() =>
              update(
                k,
                selected ? values.filter((y) => y !== x) : [...values, x],
              )
            }
          />
          {short}
        </label>
      );
    }
    return (
      <div
        key={k}
        className={
          ['multi', 'area', 'consent'].includes(type) || k === 'signature'
            ? 'sm:col-span-2 min-w-0'
            : 'min-w-0'
        }
      >
        {type === 'multi' ? (
          <fieldset {...props} tabIndex={-1} className="min-w-0">
            <legend>
              {label}
              {optional ? ' (optional)' : ''}
            </legend>
            {k === 'subjects' ? (
              Object.entries(subjects).map(([group, list]) => (
                <div key={group}>
                  <p className="mb-2 mt-4 text-sm text-muted-foreground">
                    {group}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {list.map((x) => chip(x))}
                  </div>
                </div>
              ))
            ) : k === 'slots' ? (
              days.map((day, i) => (
                <div key={day} className="mt-3 border-b pb-3">
                  <p className="mb-2 text-sm font-semibold">{day}</p>
                  <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
                    {times.map((t, j) => chip(slots[4 * i + j], t))}
                  </div>
                </div>
              ))
            ) : (
              <div className={guided && k === 'modes' ? 'mt-2 grid grid-cols-2 items-stretch gap-2 sm:grid-cols-3' : 'mt-2 flex flex-wrap gap-2'}>
                {options?.map((x) => chip(x))}
              </div>
            )}
          </fieldset>
        ) : type === 'consent' ? (
          <>
            <a
              href="/privacy"
              target="_blank"
              rel="noreferrer"
              className="underline"
            >
              Read privacy notice (new tab)
            </a>
            <label className="mt-3 flex items-start gap-3">
              <input
                {...props}
                type="checkbox"
                checked={v === 'yes'}
                onChange={(e) => update(k, e.target.checked ? 'yes' : '')}
              />
              {label}
            </label>
          </>
        ) : (
          <>
            <label className="tu-label" htmlFor={id}>
              {label}
              {optional ? ' (optional)' : ''}
            </label>
            {guided && k === 'cv' && (
              <div className="my-3 space-y-2 rounded-xl bg-muted p-4">
                <p>Paste your own CV below or build an editable draft from your experience answers. Leave out identity numbers, home addresses and student details.</p>
                <Button type="button" variant="outline" onClick={() => {
                  if (String(v).trim() && !window.confirm('Replace the text below with your latest answers?')) return;
                  update('cv', ['name', 'subjects', 'skills', 'education', 'certificates', 'employment', 'history', 'tools']
                    .filter(key => String(a[key] || '').trim())
                    .map(key => fields.find(f => f.key === key)?.label + '\n' + (Array.isArray(a[key]) ? (a[key] as string[]).join(', ') : a[key]))
                    .join('\n\n'));
                  document.getElementById(id)?.focus();
                }}>Build CV from my answers</Button>
                <p className="text-sm">Review the draft before signing. Rebuild it if you change your earlier answers.</p>
              </div>
            )}
            {type === 'select' ? (
              <select
                {...props}
                value={String(v)}
                onChange={(e) => update(k, e.target.value)}
              >
                <option value="">Select an option</option>
                {options?.map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            ) : type === 'area' ? (
              <>
                <textarea
                  {...props}
                  placeholder={
                    k === 'cv'
                      ? 'Paste your CV here, or type your education, teaching experience and subject expertise.'
                      : undefined
                  }
                  rows={k === 'cv' ? 13 : 4}
                  maxLength={k === 'cv' ? undefined : limit}
                  value={v}
                  onDrop={(e) => e.preventDefault()}
                  onChange={(e) => update(k, e.target.value)}
                />
                <p className="text-right text-xs text-muted-foreground">
                  {k === 'cv' ? '100 characters minimum · ' : ''}
                  {v.length} / {limit}
                  {v.length > limit && (
                    <strong role="alert" className="block text-destructive">
                      Shorten your CV by {v.length - limit} characters before
                      continuing.
                    </strong>
                  )}
                </p>
              </>
            ) : (
              <input
                {...props}
                autoComplete={
                  (
                    { name: 'name', email: 'email', phone: 'tel' } as Record<
                      string,
                      string
                    >
                  )[k] ?? 'off'
                }
                type={['tel', 'date', 'email'].includes(type) ? type : 'text'}
                inputMode={
                  type === 'years'
                    ? 'decimal'
                    : ['rate', 'hours'].includes(type)
                      ? 'numeric'
                      : undefined
                }
                maxLength={limit}
                value={v}
                onChange={(e) => update(k, e.target.value)}
              />
            )}
            {k === 'whatsapp' && (
              <button
                className="min-h-11 text-sm font-semibold underline"
                type="button"
                onClick={() => update(k, a.phone)}
              >
                Use mobile number
              </button>
            )}
          </>
        )}
        {err && (
          <p id={id + '-error'} className="mt-1 text-sm text-destructive">
            {err}
          </p>
        )}
      </div>
    );
  }
  return (
    <>
      <Seo
        title="Tutor and lecturer application | UniPathway"
        description="Apply for teaching in Jhelum, online or in hybrid classes. Paste your CV and choose weekly availability."
        noindex
      />
      <PublicNav />
      <main
        id="main-content"
        className="tu mx-auto [overflow-wrap:anywhere] max-w-6xl px-4 py-2 md:px-8 md:py-12"
        onDrop={(e) => e.preventDefault()}
        onDragOver={(e) => e.preventDefault()}
      >
        <Link
          to={guided ? '/january' : '/teach-with-us'}
          className="mb-2 inline-flex min-h-11 items-center gap-2 text-sm font-semibold"
        >
          <ArrowLeft size={16} />
          {guided ? 'January planning' : 'Teaching careers'}
        </Link>
        <div className="overflow-hidden rounded-3xl border bg-card shadow-sm lg:grid lg:grid-cols-[19rem_1fr]">
          <aside className="bg-gradient-to-br from-[#102e54] to-[#064739] p-4 text-white md:p-8">
            <p className="text-xs font-bold uppercase tracking-widest text-amber-200">
              Jhelum · Online
            </p>
            <h1 className="my-2 text-xl font-bold tracking-tight text-white md:text-3xl">
              Tutor &amp; lecturer application
            </h1>
            {configured && !receipt && !pending && (
              <>
                <p className="my-2 text-sm text-white/90">
                  Step {step + 1} of 6 · {steps[step]}
                </p>
                <progress
                  aria-label="Application progress"
                  value={step + 1}
                  max={6}
                  className="block h-2 w-full accent-amber-300"
                />
                {step>0 && <label className="mt-4 block text-sm font-semibold lg:hidden">
                  Review an earlier step
                  <select className="mt-1 min-h-11 w-full rounded-lg bg-card px-3 text-base text-foreground"
                    disabled={busy} value={step} onChange={e=>move(Number(e.target.value))}>
                    {steps.slice(0,step+1).map((label,index)=><option key={label} value={index}>{index+1}. {label}</option>)}
                  </select>
                </label>}
                <ol className="mt-8 hidden space-y-5 lg:block">
                  {steps.map((s, i) => (
                    <li
                      key={s}
                      aria-current={step === i ? 'step' : undefined}
                      className="flex items-center gap-3"
                    >
                      <span
                        className={
                          'grid size-8 place-items-center rounded-full border ' +
                          (i === step
                            ? 'bg-white text-primary'
                            : 'border-white/40')
                        }
                      >
                        {i < step ? <Check size={16} /> : i + 1}
                      </span>
                      {i < step ? (
                        <button
                          className="min-h-11 text-left underline underline-offset-4"
                          onClick={() => move(i)}
                          disabled={busy}
                        >
                          {s}
                        </button>
                      ) : (
                        s
                      )}
                    </li>
                  ))}
                </ol>
              </>
            )}
            {!receipt && (
              <p className="mt-3 flex gap-2 text-sm text-white/90 lg:mt-6">
                <ShieldCheck className="shrink-0" size={19} />
                Paste or type your CV in step 5.
              </p>
            )}
          </aside>
          <section className="min-w-0 p-4 md:p-9">
            <h2
              ref={heading}
              tabIndex={-1}
              className="scroll-mt-24 text-2xl font-bold tracking-tight outline-none"
            >
              {pending
                ? 'Saved application'
                : receipt
                  ? 'Application received'
                  : configured
                    ? headings[step]
                    : 'Applications temporarily unavailable'}
            </h2>
            {storageIssue && (
              <p role="alert" className="mt-3 text-sm">
                {storageIssue}
              </p>
            )}
            {!configured ? (
              <p role="status">Please try again later.</p>
            ) : pending ? (
              <div className="mt-5 space-y-4 rounded-xl border bg-secondary/40 p-4">
                <h3 className="text-lg font-bold">
                  Continue your application?
                </h3>
                <p className="text-sm">
                  There’s an unfinished application in this tab. Resume it only
                  if it’s yours. You’ll need to sign and confirm again.
                </p>
                <div className="flex flex-wrap gap-3">
                  <Button onClick={resume} className="min-h-12">
                    Resume draft
                  </Button>
                  <Button
                    variant="outline"
                    className="min-h-12"
                    onClick={removeDraft}
                  >
                    Delete draft and start again
                  </Button>
                </div>
              </div>
            ) : receipt ? (
              <p role="status" className="mt-5">
                Thank you. Your application reference is{' '}
                <strong>{receipt}</strong>.
              </p>
            ) : (
              <>
                <p className="mb-4 mt-2 text-sm text-muted-foreground">
                  {hints[step]}
                </p>
                <label className="mb-5 flex min-h-12 cursor-pointer items-start gap-3 rounded-xl border bg-secondary/40 p-3 text-sm">
                  <input
                    type="checkbox"
                    checked={remember}
                    disabled={busy}
                    onChange={(e) => {
                      if (e.target.checked) {
                        warn('');
                        keep(true);
                      } else removeDraft();
                    }}
                  />
                  <span>
                    <strong className="block">
                      {remember
                        ? 'Saving in this tab'
                        : 'Save my progress in this tab'}
                    </strong>
                    {remember
                      ? 'Return here within 24 hours. Uncheck to remove the saved copy. Your draft is cleared after submission.'
                      : 'On a private device, save answers and CV for up to 24 hours. Leave off on shared devices.'}
                  </span>
                </label>
                <form
                  noValidate
                  onSubmit={(e) => {
                    e.preventDefault();
                    void next();
                  }}
                  autoComplete="off"
                >
                  <fieldset disabled={busy} className="min-w-0">
                    {guided && Object.values(errors).some(Boolean) && (
                      <section className="mb-5 rounded-xl border border-destructive p-4" aria-label="Application corrections">
                        <h3 className="font-semibold">Check these answers</h3>
                        <ul>
                          {fields.filter(f => errors[f.key]).map(f => (
                            <li key={f.key}>
                              <button type="button" className="min-h-11 py-2 text-left underline underline-offset-4" onClick={()=>{
                                go(f.step);
                                requestAnimationFrame(()=>document.getElementById('t-'+f.key)?.focus());
                              }}>{steps[f.step]} · {f.key==='consent'?'Declaration':f.label} — {errors[f.key]}</button>
                            </li>
                          ))}
                        </ul>
                      </section>
                    )}
                    <div className="grid gap-5 sm:grid-cols-2">
                      {fields.filter((f) => f.step === step).map(field)}
                    </div>
                    {step === 3 && (
                      <p className="mt-4 text-sm text-muted-foreground">
                        Rates are your expectations per session. Leave blank to
                        discuss with HR.
                      </p>
                    )}
                    {step === 5 && (
                      <div className="space-y-4">
                        <TutorSummary a={a} edit={move} />
                        <TurnstileChallenge
                          onToken={verify}
                          resetSignal={revision}
                        />
                      </div>
                    )}
                    {Object.values(errors).some(Boolean) && (
                      <p className="mt-4 text-destructive" role="alert">
                        Check the highlighted fields.
                      </p>
                    )}
                    {notice && (
                      <p role="alert" className="mt-3 text-destructive">
                        {notice}
                      </p>
                    )}
                    <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t pt-5">
                      {step > 0 && (
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => move(step - 1)}
                        >
                          Back
                        </Button>
                      )}

                      <Button
                        type="submit"
                        className="ml-auto min-h-12 px-3 sm:px-5"
                        disabled={busy || (step === 5 && !token)}
                      >
                        {busy
                          ? 'Submitting…'
                          : step === 5
                            ? 'Submit application'
                            : step === 4
                              ? 'Review application'
                              : 'Continue'}
                        <ArrowRight size={16} />
                      </Button>
                    </div>
                  </fieldset>
                </form>
              </>
            )}
          </section>
        </div>
      </main>
      <PublicFooter teaching />
    </>
  );
}
