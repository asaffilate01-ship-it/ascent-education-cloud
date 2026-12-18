import {courseSchedule} from '@/lib/courseCampaigns';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { feeOptions, feeGuideSearchParams } from '@/lib/januaryFees';
import { introductoryLandingUrl } from '@/lib/introductoryLearning';
import type {
  AcquisitionChannel,
  AcquisitionMarket,
  AcquisitionProgramme,
} from '@/lib/januaryCampaign';

const samples = {
  tuition: {
    question:
      'A notebook costs PKR 240. What does it cost after a 25% discount?',
    choices: ['PKR 60', 'PKR 180', 'PKR 215'],
    answer: 1,
    why: 'One quarter of 240 is 60. Subtract the discount from the original price to get 180.',
  },
  ielts: {
    question:
      '“The library usually closes at six, but on Friday it closes two hours earlier.” When does it close on Friday?',
    choices: ['4 pm', '6 pm', '8 pm'],
    answer: 0,
    why: 'Earlier means subtract two hours. The exception applies to Friday.',
  },
  acca: {
    question:
      'A business buys equipment for cash. Ignoring tax, which balances change immediately?',
    choices: [
      'Cash and revenue increase',
      'Only cash decreases',
      'Equipment increases and cash decreases',
    ],
    answer: 2,
    why: 'The equipment is an asset. Its purchase exchanges one asset for another. It does not create revenue.',
  },
  technology: {
    question: 'In Python, what does len([10, 20, 30]) return?',
    choices: ['60', '3', '30'],
    answer: 1,
    why: 'len counts items. The three numbers are separate items regardless of their values.',
  },
};
type Props = {
  programme: AcquisitionProgramme;
  market: AcquisitionMarket;
  mode: 'online' | 'centre';
  channel?: AcquisitionChannel;
};
export default function ProgrammePreview({
  programme,
  market,
  mode,
  channel,
}: Props) {
  const [pick, choose] = useState<number | null>(null);
  const [index, select] = useState(-1);
  const options = feeOptions[programme];
  const fee = options[index] || options[0];
  const sample = samples[programme];
  return (
    <section
      className="mt-6 grid min-w-0 gap-5 rounded-2xl border bg-card p-4 sm:p-6 lg:grid-cols-2"
      aria-label="Course preview"
    >
      <fieldset className="min-w-0 space-y-3">
        <legend className="text-lg font-bold">Try a sample question</legend>
        <p className="text-sm">{sample.question}</p>
        <div className="grid gap-2">
          {sample.choices.map((label, i) => (
            <button
              type="button"
              key={label}
              className="flex min-h-11 items-center gap-3 rounded-lg border px-3 py-2 text-left text-sm hover:bg-accent aria-pressed:border-primary aria-pressed:bg-secondary"
              aria-pressed={pick === i}
              onClick={() => choose(i)}
            >
              <span aria-hidden="true" className="font-bold text-primary">
                {'ABC'[i]}
              </span>
              {label}
            </button>
          ))}
        </div>
        <div aria-live="polite" className="text-sm">
          {pick === null ? (
            'Practice only. Your answer stays on this page.'
          ) : (
            <>
              <strong>
                {pick === sample.answer ? 'Correct.' : 'Try again.'}
              </strong>{' '}
              {sample.why}
            </>
          )}
        </div>
      </fieldset>
      <div className="min-w-0 space-y-3 border-t pt-4 lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0">
        <h3 className="text-lg font-bold">Plan your first lesson</h3>
        {options.length === 1 ? (
          <p>{fee.label}</p>
        ) : (
          <label className="block text-sm">
            Fee example
            <select
              className="mt-1 min-h-11 w-full rounded-lg border bg-background px-2"
              value={index}
              onChange={(e) => select(Number(e.target.value))}
            >
              <option value={-1}>Example only · {options[0].label}</option>
              {options.map((o, i) => (
                <option key={o.id} value={i}>
                  {o.label}
                </option>
              ))}
            </select>
          </label>
        )}
        <p className="text-sm">
          {mode === 'centre' ? 'Jhelum centre' : 'Online'} · January 2027
          estimate
        </p>
        <p>
          <strong className="text-2xl tabular-nums">
            PKR {fee[mode].toLocaleString('en-GB')}
          </strong>{' '}
          / {fee.unit}
        </p>
        <p className="text-sm text-muted-foreground">
          {courseSchedule(programme)} {fee.availability} Confirm the timetable, final fees and availability
          with admissions. External exam charges are separate.
        </p>
        <Link
          className="flex min-h-11 items-center text-sm font-semibold underline"
          to={
            '/fees?' +
            feeGuideSearchParams(
              new URLSearchParams({ market, ...(channel ? { channel } : {}) }),
              { programme, mode, optionId: fee.id, paperCode: '' },
            )
          }
        >
          Check this fee and exclusions
        </Link>
        <Button asChild className="min-h-11">
          <Link
            to={introductoryLandingUrl(
              'trial',
              programme,
              market,
              mode,
              channel,
              options[index]?.id,
            )}
          >
            Request a trial lesson
          </Link>
        </Button>
      </div>
    </section>
  );
}
