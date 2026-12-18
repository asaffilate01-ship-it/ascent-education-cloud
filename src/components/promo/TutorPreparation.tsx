import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { teachingApplication } from '@/lib/teachingApplication';

const steps = [
  'List the subjects and levels you can teach.',
  'Summarise your teaching experience and relevant qualifications.',
  'Choose online, Jhelum or hybrid delivery and give available hours in Pakistan time.',
  'Prepare a short example of how you would explain a difficult topic.',
];
export default function TutorPreparation() {
  const [params] = useSearchParams();
  const [checked, update] = useState<boolean[]>(steps.map(() => false));
  const total = checked.filter(Boolean).length;
  return (
    <details className="rounded-xl border bg-card px-5 py-3">
      <summary className="cursor-pointer py-3 font-semibold">
        Prepare your teaching application · {total} of {steps.length}
      </summary>
      <p className="text-sm text-muted-foreground">
        You can apply now. Paste your CV as plain text in step 5 of the
        application. No file uploads are needed. You can skip this checklist.
      </p>
      {steps.map((step, i) => (
        <label
          key={step}
          className="flex min-h-11 items-start gap-3 py-3 text-sm"
        >
          <input
            type="checkbox"
            className="mt-0.5 size-4 shrink-0"
            checked={checked[i]}
            onChange={() =>
              update((old) => old.map((x, j) => (j === i ? !x : x)))
            }
          />
          {step}
        </label>
      ))}
      <p role="status" className="text-sm">
        {total === steps.length
          ? 'Checklist complete. Nothing has been submitted yet.'
          : 'Keep identity documents and references private until requested through a verified channel.'}
      </p>
      <Link
        to={teachingApplication(params)}
        className="mt-4 inline-flex min-h-12 max-w-full items-center justify-center gap-2 rounded-full bg-[#07543e] px-5 py-3 text-center text-sm font-bold text-white hover:bg-[#063e32] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-success"
      >
        Apply to teach now
        <ArrowRight aria-hidden="true" className="size-4 shrink-0" />
      </Link>
    </details>
  );
}
