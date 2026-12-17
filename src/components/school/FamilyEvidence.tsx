import { useState, useRef } from 'react';
import { db } from '@/lib/db';
type Evidence = { category: string; excerpt: string };
export default function FamilyEvidence() {
  const [data, show] = useState<Evidence[]>([]),
    [status, say] = useState('');
  const busy = useRef(false);
  async function load() {
    if (busy.current) return;
    busy.current = true;
    show([]);
    say('Checking published highlights…');
    try {
      const { data, error } = await db.rpc('school_highlights');
      if (
        error ||
        !Array.isArray(data) ||
        data.length > 6 ||
        !data.every(
          (x: Evidence) =>
            ['Family feedback', 'Learning achievement'].includes(x?.category) &&
            typeof x.excerpt === 'string' &&
            x.excerpt.length <= 320,
        )
      )
        throw Error();
      show(data);
      say(data.length ? '' : 'There are no current highlights to display.');
    } catch {
      say(
        'Highlights are unavailable. Ask admissions to see a sample learner report.',
      );
    } finally {
      busy.current = false;
    }
  }
  return (
    <section className="mt-6 rounded-2xl border bg-card p-5 sm:p-7 print:hidden">
      <p className="text-label text-muted-foreground">For parents</p>
      <h2 className="my-3 text-xl font-bold">What progress looks like</h2>
      <p className="max-w-2xl">
        Ask to see a marked task, the tutor’s feedback and the learner’s next
        attempt. Check that the feedback explains what changed.
      </p>
      <button
        type="button"
        className="my-2 min-h-11 text-left font-semibold underline underline-offset-4"
        onClick={() => void load()}
      >
        Check for published feedback and achievements
      </button>
      <p role="status">{status}</p>
      <div className="grid gap-4 sm:grid-cols-2">
        {data.map((e, i) => (
          <article key={i} className="border-l-2 border-primary pl-4">
            <h3 className="font-semibold">{e.category}</h3>
            <p>{e.excerpt}</p>
          </article>
        ))}
      </div>
    </section>
  );
}
