import {
  fields,
  steps,
  type TutorForm,
} from '../../../supabase/functions/_shared/tutor-form';
import { Button } from '@/components/ui/button';
export function TutorSummary({
  a,
  edit,
}: {
  a: TutorForm;
  edit?: (i: number) => void;
}) {
  return (
    <div className="space-y-3">
      {steps.slice(0, -1).map((s, i) => (
        <details key={s} className="min-w-0 rounded-xl border p-4">
          <summary className="cursor-pointer font-bold">{s}</summary>
          {edit && (
            <Button
              type="button"
              variant="outline"
              className="my-2"
              onClick={() => edit(i)}
            >
              Edit {s.toLowerCase()}
            </Button>
          )}
          <dl>
            {fields
              .filter((f) => f.step === i)
              .map((f) => (
                <div key={f.key} className="border-t py-3">
                  <dt className="text-sm text-muted-foreground">
                    {f.type === 'consent' ? 'Declaration accepted' : f.label}
                  </dt>
                  <dd className="whitespace-pre-wrap [overflow-wrap:anywhere]">
                    {(Array.isArray(a[f.key])
                      ? (a[f.key] as string[]).join(', ')
                      : a[f.key]) || '—'}
                  </dd>
                </div>
              ))}
          </dl>
        </details>
      ))}
    </div>
  );
}
