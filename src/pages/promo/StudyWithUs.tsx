import { schoolLink } from '@/lib/schoolRoutes';
import { useRef, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, Check, GraduationCap } from 'lucide-react';
import PublicNav from '@/components/PublicNav';
import PublicFooter from '@/components/PublicFooter';
import Seo from '@/components/Seo';
import TurnstileChallenge from '@/components/enquiry/TurnstileChallenge';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import {
  PUBLIC_MESSAGE_ROUTING_ENABLED,
  publicMessageStatus,
  verifyPublicMessageReceipt,
} from '@/lib/publicMessageDelivery';
import {
  areas,
  needsAdult,
  sections,
  steps,
  cleanStudy,
  studyErrors,
  pakistanToday,
  type StudyProfile,
} from '../../../supabase/functions/_shared/study-profile';
const titles = [
  'Tell us about the learner',
  'What would you like to study?',
  'What fits your week?',
  'What would you like to achieve?',
  'Who should we contact?',
  'Check your enquiry',
];
const nav = [...steps, 'Review'];
const input =
  'w-full min-h-12 min-w-0 scroll-mt-28 scroll-mb-32 rounded-xl border border-input bg-background p-3 font-normal text-base focus-visible:outline-primary aria-[invalid=true]:border-destructive';
export default function StudyWithUs() {
  const [params] = useSearchParams();
  const school = params.get('school') || '';
  const [p, set] = useState<StudyProfile>(() =>
    Object.hasOwn(areas, school) ? { area: school } : {},
  );
  const [step, move] = useState(0);
  const [errors, report] = useState<StudyProfile>({});
  const [token, setToken] = useState('');
  const [revision, reset] = useState(0);
  const [consent, agree] = useState(false);
  const [busy, start] = useState(false);
  const lock = useRef(false);
  const [reference, remember] = useState('');
  const [status, notify] = useState('');
  const [done, finish] = useState(false);
  const title = useRef<HTMLHeadingElement>(null);
  const review = step === steps.length;
  const groups = sections(p);
  function go(n: number) {
    move(n);
    report({});
    setToken('');
    agree(false);
    notify('');
    requestAnimationFrame(() => {
      title.current?.focus({ preventScroll: true });
      title.current?.scrollIntoView({ block: 'start' });
    });
  }
  function change(key: string, value: string) {
    const next = { ...p, [key]: value };
    if (key === 'area')
      for (const item of ['level', 'course', 'stage']) delete next[item];
    if (key === 'role' || needsAdult(next) !== needsAdult(p)) {
      for (const item of [
        'contact',
        'email',
        'phone',
        'whatsapp',
        'preference',
      ])
        delete next[item];
    }
    if (!next.whatsapp?.trim() && next.preference === 'WhatsApp')
      delete next.preference;
    set(next);
    report({ ...errors, [key]: '' });
  }
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (lock.current || done) return;
    for (let n = 0; n <= Math.min(step, 4); n++) {
      const bad = studyErrors(p, n);
      if (Object.keys(bad).length) {
        if (n !== step) go(n);
        report(bad);
        requestAnimationFrame(() =>
          document.getElementById('study-' + Object.keys(bad)[0])?.focus(),
        );
        return;
      }
    }
    if (!review) {
      go(step + 1);
      return;
    }
    if (!consent || !token || !PUBLIC_MESSAGE_ROUTING_ENABLED) return;
    const id = reference || crypto.randomUUID();
    lock.current = true;
    start(true);
    remember(id);
    try {
      const { data, error } = await supabase.functions.invoke(
        'unipathway-public-message',
        {
          body: {
            request_id: id,
            channel: 'admissions',
            tenant_slug: 'unipathway',
            privacy_acknowledged: true,
            study_profile: cleanStudy(p),
            captcha_token: token,
          },
        },
      );
      if (error) {
        if (
          !reference &&
          [400, 403, 413, 429].includes(error.context?.status)
        ) {
          remember('');
          notify(
            error.context.status === 429
              ? 'Too many attempts. Please wait before trying again.'
              : 'Check your details and complete the security check again.',
          );
          return;
        }
        throw error;
      }
      const receipt = verifyPublicMessageReceipt(data, id, 'admissions');
      notify(publicMessageStatus(receipt, 'admissions'));
      if (receipt.complete || !receipt.retryAvailable) {
        finish(true);
        set({});
        requestAnimationFrame(() => title.current?.focus());
      }
    } catch {
      notify(
        'We could not confirm receipt. Retry with this reference or contact admissions.',
      );
    } finally {
      setToken('');
      reset((x) => x + 1);
      start(false);
      lock.current = false;
    }
  }
  return (
    <>
      <Seo
        canonical="/study-with-us"
        title="Study with us | UniPathway"
        description="Ask about tuition, qualifications and courses online across Pakistan or in Jhelum. Learners, parents and guardians can request guidance."
      />
      <PublicNav />
      <main id="main-content" className="bg-secondary/40 px-3 py-4 sm:px-4 sm:py-6 lg:py-14">
        <div className="mx-auto grid max-w-6xl items-start gap-4 lg:gap-6 lg:grid-cols-[19rem_1fr]">
          <aside className="rounded-2xl bg-primary p-4 text-primary-foreground sm:p-6 lg:rounded-3xl lg:p-8">
            <GraduationCap className="float-left mr-3 size-7 lg:float-none lg:mb-4 lg:size-9" aria-hidden />
            <h1 className="text-xl font-bold sm:text-2xl lg:text-3xl">Study with us</h1>
            <p className="mt-2 clear-both text-sm leading-relaxed lg:mt-3">
              Tell us what you want to learn. Admissions can help you compare
              courses, fees and times. This enquiry won’t reserve a place.
            </p>
            <Link to={schoolLink('/find-a-course',params)} className="mt-3 inline-flex min-h-11 items-center rounded-xl bg-white px-4 text-sm font-bold text-[#1455bd]">Compare courses and fees</Link>
            {!done && (
              <ol
                aria-label="Enquiry progress"
                className="mt-6 hidden space-y-4 lg:block"
              >
                {nav.map((x, i) => (
                  <li
                    key={x}
                    aria-current={step === i ? 'step' : undefined}
                    className="flex items-center gap-3"
                  >
                    <span
                      className={
                        'grid size-8 place-items-center rounded-full border ' +
                        (step >= i ? 'bg-background text-primary' : '')
                      }
                    >
                      {step > i ? (
                        <Check aria-label="Completed" size={16} />
                      ) : (
                        i + 1
                      )}
                    </span>
                    {x}
                  </li>
                ))}
              </ol>
            )}
          </aside>
          <section className="min-w-0 rounded-2xl border bg-card p-4 shadow-sm sm:p-7 lg:rounded-3xl lg:p-9">
            {!done && (
              <>
                <div className="mb-3 flex gap-1" aria-hidden>
                  {nav.map((x, i) => (
                    <span
                      key={x}
                      className={
                        'h-1.5 flex-1 rounded-full ' +
                        (i <= step ? 'bg-primary' : 'bg-muted')
                      }
                    />
                  ))}
                </div>
                <p className="text-sm font-semibold text-primary">
                  Step {step + 1} of 6 · {nav[step]}
                </p>
              </>
            )}
            <h2
              tabIndex={-1}
              ref={title}
              id="study-enquiry"
              className="mb-5 mt-2 scroll-mt-24 text-xl sm:text-2xl font-bold outline-none"
            >
              {done ? 'Enquiry recorded' : titles[step]}
            </h2>
            {status && (
              <div role="status" className="mb-4 rounded-xl bg-secondary p-4">
                {status}
                {reference && (
                  <p className="mt-2 break-all font-mono text-sm">
                    Reference {reference}
                  </p>
                )}
              </div>
            )}
            {done ? (
              <Link className="underline" to="/schools">
                Browse schools
              </Link>
            ) : !PUBLIC_MESSAGE_ROUTING_ENABLED ? (
              <a href="mailto:admissions@unipathway.pk">
                Email admissions@unipathway.pk
              </a>
            ) : (
              <form noValidate onSubmit={submit}>
                {!review ? (
                  <>
                    <p className="mb-5 text-sm text-muted-foreground">
                      {step === 4
                        ? needsAdult(p)
                          ? 'For learners under 18, use a parent or guardian’s contact details only.'
                          : 'Use the details of the person making this enquiry.'
                        : step === 3
                          ? 'Keep it brief. Leave out medical details, ID numbers and financial information.'
                          : 'Answer for the learner. Fields marked optional can be skipped.'}
                    </p>
                    <div className="grid gap-5 sm:grid-cols-2">
                      {groups[step].map((f) => {
                        const id = 'study-' + f.key;
                        const props = {
                          id,
                          className: input,
                          value: p[f.key] || '',
                          required: !f.optional,
                          'aria-invalid': !!errors[f.key],
                          'aria-describedby': errors[f.key]
                            ? id + '-error'
                            : undefined,
                          onChange: (
                            e: React.ChangeEvent<
                              | HTMLInputElement
                              | HTMLSelectElement
                              | HTMLTextAreaElement
                            >,
                          ) => change(f.key, e.target.value),
                        };
                        return (
                          <div
                            key={id}
                            className={
                              'min-w-0 ' +
                              (step === 1 || f.max >= 400 || f.label.length > 30
                                ? 'sm:col-span-2'
                                : '')
                            }
                          >
                            <label
                              htmlFor={id}
                              className="mb-2 block text-sm font-semibold"
                            >
                              {f.label}
                              {f.optional ? ' (optional)' : ''}
                            </label>
                            {f.choices ? (
                              <select {...props}>
                                <option value="">Choose an option</option>
                                {f.choices.map((c) => (
                                  <option key={c} value={c}>
                                    {f.key === 'area' ? areas[c][0] : c}
                                  </option>
                                ))}
                              </select>
                            ) : f.max >= 400 ? (
                              <textarea
                                {...props}
                                rows={3}
                                maxLength={f.max}
                                placeholder={f.example}
                              />
                            ) : (
                              <input
                                {...props}
                                type={
                                  f.key === 'date'
                                    ? 'date'
                                    : f.key === 'email'
                                      ? 'email'
                                      : ['phone', 'whatsapp'].includes(f.key)
                                        ? 'tel'
                                        : 'text'
                                }
                                inputMode={
                                  f.key === 'age' ? 'numeric' : undefined
                                }
                                min={
                                  f.key === 'date' ? pakistanToday() : undefined
                                }
                                maxLength={f.max}
                                placeholder={f.example}
                              />
                            )}
                            {errors[f.key] && (
                              <span
                                id={id + '-error'}
                                role="alert"
                                className="text-sm text-destructive"
                              >
                                {errors[f.key]}
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </>
                ) : (
                  <>
                    {groups.map((group, i) => (
                      <section key={i} className="mb-4 rounded-xl border p-4">
                        <div className="flex items-center justify-between">
                          <h3 className="font-bold">{steps[i]}</h3>
                          {!reference && (
                            <button
                              className="min-h-11 text-primary underline"
                              type="button"
                              onClick={() => go(i)}
                            >
                              Edit {steps[i].toLowerCase()}
                            </button>
                          )}
                        </div>
                        <dl>
                          {group
                            .filter((f) => p[f.key]?.trim())
                            .map((f) => (
                              <div
                                key={f.key}
                                className="grid gap-1 py-1 text-sm sm:grid-cols-2"
                              >
                                <dt className="text-muted-foreground">
                                  {f.label}
                                </dt>
                                <dd className="[overflow-wrap:anywhere]">
                                  {f.key === 'area'
                                    ? areas[p.area][0]
                                    : p[f.key]}
                                </dd>
                              </div>
                            ))}
                        </dl>
                      </section>
                    ))}
                    <label className="flex gap-3 py-4 text-sm">
                      <input
                        type="checkbox"
                        className="size-5 shrink-0"
                        checked={consent}
                        disabled={!!reference}
                        onChange={(e) => agree(e.target.checked)}
                      />
                      <span>
                        I’ve read the{' '}
                        <Link
                          to="/privacy"
                          target="_blank"
                          className="underline"
                        >
                          privacy notice
                        </Link>{' '}
                        and agree to UniPathway storing this enquiry and
                        contacting the named person.{' '}
                        {needsAdult(p)
                          ? 'The parent or guardian named above has authorised this enquiry.'
                          : p.role !== 'Learner'
                            ? 'I have the learner’s permission.'
                            : ''}
                      </span>
                    </label>
                    <TurnstileChallenge
                      onToken={setToken}
                      resetSignal={revision}
                    />
                  </>
                )}
                <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t pt-4">
                  {step > 0 && !reference ? (
                    <Button
                      type="button"
                      variant="outline"
                      className="min-h-12 rounded-full px-4"
                      onClick={() => go(step - 1)}
                    >
                      Back
                    </Button>
                  ) : (
                    <span className="hidden sm:inline" />
                  )}
                  <Button
                    type="submit"
                    className="min-h-12 flex-1 rounded-full px-3 sm:flex-none sm:px-6"
                    disabled={busy || (review && (!token || !consent))}
                  >
                    {busy
                      ? 'Sending…'
                      : reference
                        ? 'Retry enquiry'
                        : review
                          ? 'Send enquiry'
                          : step === 4
                            ? 'Review enquiry'
                            : 'Continue'}
                    <ArrowRight aria-hidden className="ml-2 size-4" />
                  </Button>
                </div>
              </form>
            )}
          </section>
        </div>
      </main>
      <PublicFooter />
    </>
  );
}
