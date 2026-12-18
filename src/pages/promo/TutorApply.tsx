import TutorInterest from '@/components/promo/TutorInterest';
import Seo from '@/components/Seo';
import { TutorSummary } from '@/components/enquiry/TutorSummary';
import { useState, useRef, useEffect } from 'react';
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
import { tutorIntakeOpen as open } from '@/lib/teachingApplication';
const headings = [
  'How can we reach you?',
  'What can you teach?',
  'Tell us about your experience',
  'When can you teach?',
  'Your CV and declaration',
  'Check your application',
];
const hints = [
  'Already emailed us? Please complete this form once so HR can match your earlier enquiry.',
  'Choose all that apply. Use the details box for specific papers and levels.',
  'Include teaching and industry work. Enter zero or “None” where you are just starting out.',
  'Select every window that works for you. Give exact limits below. These are preferences, not confirmed shifts.',
  'Paste text only. Remove identity numbers, home address, date of birth and other people’s contact details.',
  'Check each section before sending. We use your choices and CV keywords to suggest subjects for human review.',
];
export default function TutorApply() {
  const [a, set] = useState(emptyForm),
    [step, go] = useState(0),
    [errors, show] = useState<Record<string, string>>({}),
    [token, verify] = useState(''),
    [revision, reset] = useState(0),
    [busy, lock] = useState(false),
    [notice, say] = useState(''),
    [receipt, done] = useState('');
  const heading = useRef<HTMLHeadingElement>(null),
    request = useRef(''),
    sending = useRef(false);
  useEffect(() => {
    if (step || receipt) heading.current?.focus();
  }, [step, receipt]);
  function move(i: number) {
    show({});
    say('');
    verify('');
    go(i);
    requestAnimationFrame(() => heading.current?.focus());
  }
  function update(k: string, v: string | string[]) {
    request.current = '';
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
    if (!open || !token) return;
    sending.current = true;
    lock(true);
    say('');
    try {
      request.current ||= crypto.randomUUID();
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
              <div className="mt-2 flex flex-wrap gap-2">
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
        className="tu mx-auto [overflow-wrap:anywhere] max-w-6xl px-4 py-6 md:px-8 md:py-12"
        onDrop={(e) => e.preventDefault()}
        onDragOver={(e) => e.preventDefault()}
      >
        <Link
          to="/teach-with-us"
          className="mb-5 inline-flex min-h-11 items-center gap-2 text-sm font-semibold"
        >
          <ArrowLeft size={16} />
          Teaching careers
        </Link>
        <div className="overflow-hidden rounded-3xl border bg-card shadow-sm lg:grid lg:grid-cols-[19rem_1fr]">
          <aside className="bg-gradient-to-br from-[#102e54] to-[#064739] p-6 text-white md:p-8">
            <p className="text-xs font-bold uppercase tracking-widest text-amber-200">
              Jhelum · Online
            </p>
            <h1 className="my-3 text-2xl font-bold tracking-tight text-white md:text-3xl">
              Tutor &amp; lecturer application
            </h1>
            {open && !receipt && (
              <>
                <p className="my-4 text-sm text-white/90">
                  Step {step + 1} of 6 · {steps[step]}
                </p>
                <progress
                  value={step + 1}
                  max={6}
                  className="block h-2 w-full accent-amber-300"
                />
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
                          className="underline"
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
            <p className="mt-6 flex gap-2 text-sm text-white/90">
              <ShieldCheck className="shrink-0" size={19} />
              Plain text only. No attachments.{' '}
              {open && !receipt && 'Leaving this page clears your draft.'}
            </p>
          </aside>
          <section className="min-w-0 p-5 md:p-9">
            <h2
              ref={heading}
              tabIndex={-1}
              className="text-2xl font-bold tracking-tight outline-none"
            >
              {!open
                ? 'Teach with UniPathway'
                : receipt
                  ? 'Application received'
                  : headings[step]}
            </h2>
            {!open ? (
              <div className="mt-4 space-y-4">
                <p>
                  Teach online, at our Jhelum centre or both. We offer
                  competitive session pay, full LMS access and opportunities for
                  regular classes based on demand.
                </p>
                <TutorInterest />
                <h3 className="pt-3 text-lg font-bold">Application preview</h3>
                <p role="status" className="text-sm text-muted-foreground">
                  Online applications are currently closed. You can explore the
                  questions below without entering personal details.
                </p>
                {steps.slice(0, -1).map((label, i) => (
                  <details key={label} className="rounded-xl border px-4">
                    <summary className="cursor-pointer py-4 font-bold">
                      {i + 1}. {label}
                    </summary>
                    <ul className="list-disc space-y-3 pb-5 pl-5 text-sm leading-relaxed">
                      {fields
                        .filter((f) => f.step === i)
                        .map((f) => (
                          <li key={f.key}>
                            {f.label}
                            {f.optional ? ' (optional)' : ''}
                            {f.options && (
                              <p className="mt-1 text-muted-foreground">
                                {f.key === 'slots'
                                  ? 'Monday to Sunday · ' + times.join(' · ')
                                  : f.options.join(' · ')}
                              </p>
                            )}
                          </li>
                        ))}
                    </ul>
                  </details>
                ))}
              </div>
            ) : receipt ? (
              <p role="status" className="mt-5">
                Save your reference <strong>{receipt}</strong>. Our recruitment
                team will review your application and use your contact details
                for follow-up.
              </p>
            ) : (
              <>
                <p className="mb-6 mt-2 text-muted-foreground">{hints[step]}</p>
                <form
                  noValidate
                  onSubmit={(e) => {
                    e.preventDefault();
                    void next();
                  }}
                  autoComplete="off"
                >
                  <fieldset disabled={busy} className="min-w-0">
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
                        {open && (
                          <TurnstileChallenge
                            onToken={verify}
                            resetSignal={revision}
                          />
                        )}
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
                    <div className="mt-7 flex flex-wrap justify-between gap-3 border-t pt-5">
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
                        className="ml-auto min-h-12"
                        disabled={busy || (step === 5 && (!open || !token))}
                      >
                        {busy
                          ? 'Sending…'
                          : step === 5
                            ? 'Send application'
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
