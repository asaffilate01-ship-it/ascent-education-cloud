import { SubjectPicker } from '@/components/school/TuitionPricing';
import { tuitionSchedule, tuitionSummary } from '@/lib/tuitionPricing';
import { tuitionSubjects } from '@/lib/launchPhases';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2 } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { campaignContact } from '@/lib/januaryCampaign';
import { whatsappUrl } from '@/lib/publicContact';

import TurnstileChallenge from './TurnstileChallenge';

export type FamilySelection = {
  title: string;
  details: string;
  parent?: boolean;
  tuitionRate?: number;
};
type Details = {
  name: string;
  email: string;
  phone: string;
  subject: string;
  message: string;
};
type Props = {
  selection: FamilySelection;
  details: Details;
  change: (next: Details) => void;
  onSubmit: React.FormEventHandler<HTMLFormElement>;
  sending: boolean;
  attempt: { id: string; retry: boolean } | null;
  feedback: { kind: string; message: string } | null;
  secure: boolean;
  onToken: (s: string) => void;
  revision: number;
  token: string;
  consent: boolean;
  agree: (v: boolean) => void;
};
export function FamilyForm(p: Props) {
  const [parent, setParent] = useState(p.selection.parent ?? false);
  const [support, setSupport] = useState(false);
  const [when, setWhen] = useState('Please suggest times');
  const [board, setBoard] = useState('');
  const [subjects, setSubjects] = useState<string[]>([]);
  const selected =
    subjects.length && p.selection.tuitionRate
      ? [
          subjects.join(' + '),
          tuitionSummary(subjects.length, p.selection.tuitionRate),
        ].join(' · ')
      : '';
  const locked = p.sending || !!p.attempt;
  const message = [
    parent ? 'Parent or guardian' : 'Student',
    p.selection.title,
    p.selection.details,
    selected && 'Subjects: ' + selected,
    board.trim() && 'Board: ' + board.trim(),
    'Preferred time: ' + when,
    'Please confirm availability, entry requirements, timetable and total fees.',
    support &&
      'Please advise on instalments and any fee support I may qualify for.',
    p.details.message.trim(),
  ]
    .filter(Boolean)
    .join('\n');
  const sent = p.feedback?.kind === 'success';
  if (sent && !p.attempt)
    return (
      <div
        role="status"
        className="space-y-3 rounded-2xl border border-success/20 bg-success/5 p-4"
      >
        <CheckCircle2 className="text-success" aria-hidden="true" />
        <h3 className="text-xl font-bold">Interest registered</h3>
        {p.secure && <p className="break-words">{p.feedback?.message}</p>}
        <p>
          Admissions has received your enquiry. Your place and fees still need
          confirmation.
        </p>
      </div>
    );
  return (
    <form className="space-y-3 text-sm" onSubmit={p.onSubmit}>
      <input type="hidden" name="enquiry" value={message} />
      <fieldset disabled={locked} className="min-w-0 space-y-3">
        <legend className="font-semibold">
          Who is asking? Under 18s need a parent or guardian.
        </legend>
        <div className="grid grid-cols-2 gap-2">
          {['Adult student', 'Parent / guardian'].map((label, i) => (
            <button
              type="button"
              key={label}
              aria-pressed={parent === !!i}
              onClick={() => setParent(!!i)}
              className="min-h-11 rounded-lg border px-1 font-semibold aria-pressed:border-primary aria-pressed:bg-secondary"
            >
              {label}
            </button>
          ))}
        </div>
        {p.selection.tuitionRate && (
          <div className="space-y-3">
            <p className="font-medium">{tuitionSchedule}</p>
            <p>Leave subjects blank if you need advice.</p>
            <SubjectPicker
              rate={p.selection.tuitionRate}
              choices={tuitionSubjects}
              subjects={subjects}
              change={setSubjects}
            />
            <label className="block">
              Exam board (optional)
              <Input
                maxLength={120}
                placeholder="e.g. FBISE or Cambridge"
                value={board}
                onChange={(e) => setBoard(e.target.value)}
              />
            </label>
          </div>
        )}
        <div className="grid min-w-0 items-end gap-3 sm:grid-cols-2">
          {(['name', 'email', 'phone'] as const).map((key) => (
            <label key={key} className="block font-medium">
              {key === 'name'
                ? parent
                  ? 'Parent or guardian name'
                  : 'Your name'
                : key === 'email'
                  ? 'Your email'
                  : 'Phone or WhatsApp (optional)'}
              <Input
                className="mt-1 h-11 text-base"
                autoComplete={key === 'phone' ? 'tel' : key}
                required={key !== 'phone'}
                type={
                  key === 'name' ? 'text' : key === 'phone' ? 'tel' : 'email'
                }
                pattern={
                  key === 'name'
                    ? '.*\\S.*\\S.*'
                    : key === 'phone'
                      ? '(?=(?:[^0-9]*[0-9]){7})[+0-9 \\(\\)\\-]{7,20}'
                      : undefined
                }
                maxLength={key === 'name' ? 100 : key === 'phone' ? 20 : 254}
                value={p.details[key]}
                onChange={(e) =>
                  p.change({ ...p.details, [key]: e.target.value })
                }
              />
            </label>
          ))}
          <label className="block min-w-0">
            Preferred class time (PKT)
            <select
              className="mt-1 min-h-11 w-full rounded-lg border bg-background px-3 text-base"
              value={when}
              onChange={(e) => setWhen(e.target.value)}
            >
              {[
                'Please suggest times',
                'Morning',
                'Afternoon',
                'Evening',
                'Weekend',
              ].map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </label>
        </div>
        <label className="flex min-h-11 items-center gap-3">
          <input
            type="checkbox"
            className="size-5 shrink-0"
            checked={support}
            onChange={(e) => setSupport(e.target.checked)}
          />
          Ask about instalments or fee support
        </label>
        <label className="block">
          Any questions? (optional)
          <textarea
            className="mt-1 w-full rounded-lg border bg-background p-2 text-base"
            maxLength={650}
            rows={2}
            value={p.details.message}
            onChange={(e) =>
              p.change({ ...p.details, message: e.target.value })
            }
          />
        </label>
        <label className="flex gap-3">
          <input
            className="mt-1 size-5 shrink-0"
            type="checkbox"
            required
            checked={p.consent}
            onChange={(e) => p.agree(e.target.checked)}
          />
          <span>
            I agree to UniPathway contacting me about this enquiry.{' '}
            <Link
              target="_blank"
              rel="noopener noreferrer"
              to="/privacy"
              className="underline"
            >
              Privacy notice
            </Link>
          </span>
        </label>
      </fieldset>
      {p.secure && (
        <TurnstileChallenge onToken={p.onToken} resetSignal={p.revision} />
      )}
      {p.secure && !p.attempt && (
        <p className="text-sm text-muted-foreground">
          We’ll email your reference and send your request to admissions.
        </p>
      )}
      {p.feedback && <p role="alert">{p.feedback.message}</p>}
      {p.attempt && <p className="break-all">Reference {p.attempt.id}</p>}
      <Button
        type="submit"
        disabled={
          p.sending || p.attempt?.retry === false || (p.secure && !p.token)
        }
        className="min-h-12 w-full"
      >
        {p.sending
          ? 'Sending…'
          : p.attempt
            ? 'Retry same enquiry'
            : selected && subjects.length !== 2
              ? 'Request a tuition quote'
              : 'Send my interest'}
      </Button>
      <p className="text-center text-muted-foreground">
        No payment or account needed.{' '}
        <a
          className="inline-flex min-h-11 items-center font-semibold text-primary underline"
          target="_blank"
          rel="noopener noreferrer"
          href={whatsappUrl(
            campaignContact.international,
            'Please advise on ' +
              p.selection.title +
              ' · ' +
              p.selection.details +
              (selected ? ' · ' + selected : ''),
          )}
        >
          Ask on WhatsApp
        </a>
      </p>
    </form>
  );
}
