import { useState } from 'react';
import { feeOptions, type FeeMode } from '@/lib/januaryFees';
import { Link } from 'react-router-dom';
import { ArrowRight, CalendarDays, Clock3, Check } from 'lucide-react';
import {
  compactTuitionLabel,
  maxTuitionSubjects,
  tuitionBase,
  tuitionMoney,
  tuitionQuote,
  sessionMinutes,
  sessionsPerWeek,
} from '@/lib/tuitionPricing';

export function WeeklyPrice({
  count,
  rate,
}: {
  count: number;
  rate: number | null;
}) {
  const quote = rate ? tuitionQuote(count, rate) : null;
  return (
    <div
      role="status"
      aria-atomic="true"
      className="rounded-xl border border-success/25 bg-success/5 p-4 text-sm"
    >
      {quote ? (
        <>
          <div className="flex flex-wrap items-baseline justify-between gap-x-2">
            <strong className="text-xl tabular-nums">
              {tuitionMoney(quote.monthly)}{' '}
              <span className="text-sm font-medium">/ month</span>
            </strong>
            {quote.discount > 0 && (
              <span className="font-bold text-success">
                {quote.discount}% off
              </span>
            )}
          </div>
          {quote.saving > 0 && (
            <p className="mt-1">
              Save {tuitionMoney(quote.saving)} on{' '}
              {tuitionMoney(quote.subtotal)} each month.
            </p>
          )}
          <p className="mt-1">
            {count} {count === 1 ? 'subject' : 'subjects'} · {quote.sessions}{' '}
            sessions a week · {sessionMinutes} min each
          </p>
        </>
      ) : !rate ? (
        <>
          <strong>Ask admissions for a tailored quote</strong>
          <p>
            {count * sessionsPerWeek} weekly sessions of {sessionMinutes}{' '}
            minutes. Admissions will confirm your fee and timetable.
          </p>
        </>
      ) : (
        <>
          <strong>{tuitionBase(rate)}</strong>
          <p>Select subjects to see your monthly fee and weekly schedule.</p>
        </>
      )}
    </div>
  );
}

export function SubjectPicker({
  choices,
  subjects,
  change,
  rate,
}: {
  rate: number | null;
  choices: readonly string[];
  subjects: string[];
  change: (next: string[]) => void;
}) {
  return (
    <fieldset className="min-w-0">
      <legend className="mb-2 text-sm font-semibold">
        Choose your subjects
      </legend>
      <p className="mb-3 text-sm text-muted-foreground" aria-live="polite">
        {subjects.length} of 4 selected.{' '}
        {subjects.length === maxTuitionSubjects
          ? 'Deselect a subject to change your selection.'
          : 'Choose up to four for one learner.'}
      </p>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,8.5rem),1fr))] gap-2">
        {choices.map((s) => (
          <label
            key={s}
            className="!flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border bg-background px-3 py-2 text-sm font-medium has-[:disabled]:cursor-not-allowed has-[:disabled]:bg-muted has-[:disabled]:text-muted-foreground has-[:checked]:border-success has-[:checked]:bg-success/5 focus-within:ring-2 focus-within:ring-primary"
          >
            <input
              type="checkbox"
              className="size-4 shrink-0 accent-primary"
              disabled={
                subjects.length >= maxTuitionSubjects && !subjects.includes(s)
              }
              checked={subjects.includes(s)}
              onChange={(e) =>
                change(
                  e.target.checked
                    ? [...subjects, s]
                    : subjects.filter((x) => x !== s),
                )
              }
            />
            {s}
          </label>
        ))}
      </div>
      <div className="mt-3">
        <WeeklyPrice rate={rate} count={subjects.length} />
      </div>
    </fieldset>
  );
}

export function TuitionPricing({
  full = false,
  mode,
  optionId,
}: {
  full?: boolean;
  mode?: FeeMode;
  optionId?: string;
}) {
  const [year, setYear] = useState('pk9');
  const [delivery, setDelivery] = useState<FeeMode>('online');
  const selected =
    feeOptions.tuition.find((x) => x.id === (optionId ?? year)) ??
    feeOptions.tuition[0];
  const format = mode ?? delivery;
  const rate = selected[format];
  const control =
    'block mt-1 w-full min-w-0 min-h-12 rounded-xl border bg-background px-3 text-base font-semibold text-foreground';

  return (
    <section
      aria-label="Monthly tuition fees"
      className="my-5 overflow-hidden rounded-2xl border bg-card shadow-sm"
    >
      <div className="bg-primary px-5 py-5 text-primary-foreground sm:px-6">
        <p className="text-xs font-bold uppercase tracking-widest">
          School tuition · Classes 9–12
        </p>
        <div className="my-4 flex flex-wrap items-end gap-3 text-sm font-medium">
          {optionId ? (
            <span>{selected.label}</span>
          ) : (
            <label className="min-w-0 flex-auto">
              Class and board
              <select
                aria-label="Compare tuition by class"
                className={control}
                value={year}
                onChange={(e) => setYear(e.target.value)}
              >
                {feeOptions.tuition.map((item) => (
                  <option key={item.id} value={item.id}>
                    {compactTuitionLabel(item.label)}
                  </option>
                ))}
              </select>
            </label>
          )}
          {mode ? (
            <span>· {mode === 'centre' ? 'Jhelum centre' : 'Online'}</span>
          ) : (
            <label className="min-w-0 flex-auto">
              Study mode
              <select
                aria-label="Compare tuition by study mode"
                className={control}
                value={delivery}
                onChange={(e) => setDelivery(e.target.value as FeeMode)}
              >
                <option value="online">Online</option>
                <option value="centre">Jhelum centre</option>
              </select>
            </label>
          )}
        </div>
        <h2
          aria-live="polite"
          className="mt-2 text-xl font-bold tracking-tight sm:text-2xl"
        >
          {tuitionBase(rate)}
        </h2>
        <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm font-medium">
          <span className="inline-flex items-center gap-2">
            <CalendarDays className="size-4 shrink-0" aria-hidden="true" />
            {sessionsPerWeek} sessions per week per subject
          </span>
          <span className="inline-flex items-center gap-2">
            <Clock3 className="size-4 shrink-0" aria-hidden="true" />
            {sessionMinutes} minutes per session
          </span>
        </div>
      </div>
      <div className="p-4 sm:p-6">
        <div
          className={
            'grid gap-2 ' + (full ? 'sm:grid-cols-2 lg:grid-cols-4' : '')
          }
        >
          {[1, 2, 3, 4].map((count) => {
            const q = tuitionQuote(count, rate)!;
            return (
              <div
                key={count}
                className={
                  'grid grid-cols-[1fr_auto] items-center gap-x-2 gap-y-1 rounded-xl border px-3 py-3 ' +
                  (full ? 'sm:block ' : '') +
                  (count === 4
                    ? 'border-success/40 bg-success/5'
                    : 'bg-background')
                }
              >
                <p className="text-sm font-semibold">
                  {count} {count === 1 ? 'subject' : 'subjects'}
                </p>
                <p
                  className={
                    full
                      ? 'sm:my-1 sm:text-xl font-bold tabular-nums'
                      : 'font-bold tabular-nums'
                  }
                >
                  {tuitionMoney(q.monthly)}
                  <span className="text-xs font-normal"> / mo</span>
                </p>
                <p className="col-span-2 text-sm font-semibold text-success">
                  {q.discount ? q.discount + '% off' : 'Standard rate'}
                </p>
                {full && (
                  <p className="col-span-2 w-full text-sm text-muted-foreground sm:mt-2">
                    {q.sessions} sessions a week
                    {q.saving ? ' · Save ' + tuitionMoney(q.saving) : ''}
                  </p>
                )}
              </div>
            );
          })}
        </div>
        <p className="mt-3 text-sm text-muted-foreground">
          The discount applies to the full monthly tuition fee for one learner.
          Choose up to four subjects. External exam fees are separate.
        </p>
        {full && (
          <div className="mt-5 grid gap-4 border-t pt-5 lg:grid-cols-3">
            {[
              [
                'Match the syllabus',
                'Choose your class, board and subjects. Bring a recent marked paper so your tutor can identify gaps, from algebra to exam technique.',
              ],
              [
                'Plan your week',
                'For example, maths on Monday, Wednesday and Friday plus physics on Tuesday, Thursday and Saturday gives 4½ hours of teaching. Confirm actual times before enrolling.',
              ],
              [
                'Track progress',
                'Ask your tutor to review homework, highlight recurring errors and agree a revision target. Verified parents can follow shared attendance and released feedback.',
              ],
            ].map(([title, body]) => (
              <div key={title}>
                <h3 className="flex items-center gap-2 font-bold">
                  <Check
                    aria-hidden="true"
                    className="size-4 shrink-0 text-success"
                  />
                  {title}
                </h3>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                  {body}
                </p>
              </div>
            ))}
          </div>
        )}
        {full && !optionId && (
          <Link
            className="mt-5 inline-flex min-h-12 items-center gap-2 rounded-xl bg-primary px-4 py-3 font-semibold text-primary-foreground"
            to={`/fees?programme=tuition&option=${selected.id}&mode=${format}`}
          >
            Choose subjects and register interest{' '}
            <ArrowRight aria-hidden="true" className="size-4 shrink-0" />
          </Link>
        )}
      </div>
    </section>
  );
}
