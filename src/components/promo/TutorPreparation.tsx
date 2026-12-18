import { useState } from 'react';
const steps = [
  'List the subjects and levels you can teach.',
  'Summarise your teaching experience and relevant qualifications.',
  'Choose online, Jhelum or hybrid delivery and give available hours in Pakistan time.',
  'Prepare a short example of how you would explain a difficult topic.',
];
export default function TutorPreparation() {
  const [checked, update] = useState<boolean[]>(steps.map(() => false));
  const total = checked.filter(Boolean).length;
  return (
    <details className="rounded-xl border bg-card px-5 py-3">
      <summary className="cursor-pointer py-3 font-semibold">
        Prepare your teaching application · {total} of {steps.length}
      </summary>
      <p className="text-sm text-muted-foreground">
        Optional checklist for this visit. Have a plain-text CV ready to paste
        into the application.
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
    </details>
  );
}
