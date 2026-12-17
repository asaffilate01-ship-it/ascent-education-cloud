import { useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { callCoach, type LabKind } from '@/lib/labs/labApi';
const lessons = {
  tech: [
    [
      'Python loops',
      'Predict the result of adding 1, 2 and 3 in a loop.',
      'Trace the running total and then test it with a list of two different numbers.',
      'What should the total be for an empty list, and why?',
    ],
    [
      'Filtering SQL rows',
      'Compare a result with five rows to a filtered result with two.',
      'Write a query on fictitious stock to return items with fewer than five units. Test the boundary value.',
      'Why does a row with exactly five units stay out of the result?',
    ],
    [
      'Evaluating AI summaries',
      'Underline the claims in a short fictional report.',
      'Compare two summaries with the report. Mark each unsupported claim and rewrite one sentence.',
      'Which claim needed evidence and what did you change?',
    ],
  ],
  language: [
    [
      'IELTS speaking practice',
      'Describe a place in one sentence.',
      'Give a 60-second description with a reason and an example. Repeat with a partner who asks one follow-up question.',
      'Which specific example made your answer clearer?',
    ],
    [
      'Listening for detail',
      'Predict two times you might hear in a timetable announcement.',
      'Read a fictional travel announcement twice, changing a departure from six to seven. Learners note the revised time.',
      'Which words told you that the original time had changed?',
    ],
    [
      'Comparing two opinions',
      'Give two ways of expressing a preference.',
      'In pairs, compare studying at home and in class. Support each view with one example.',
      'What phrase helped you disagree politely?',
    ],
  ],
};
export default function LabPlanner({
  kind,
  apply,
}: {
  kind: LabKind;
  apply: (title: string) => void;
}) {
  const [index, select] = useState(0);
  const [title, start, practice, exit] = lessons[kind][index];
  const template = [
    title,
    '5 min — ' + start,
    '20 min — ' + practice,
    '5 min — ' + exit,
  ].join('\n\n');
  const [draft, edit] = useState(template);
  const [status, say] = useState('');
  const [busy, wait] = useState(false);
  const lock = useRef(false);
  const [reviewed, approve] = useState(false);
  async function generate() {
    if (lock.current) return;
    lock.current = true;
    wait(true);
    say('Preparing a draft…');
    approve(false);
    try {
      const result = await callCoach<{ output: string }>({
        action: 'playground',
        system:
          'Draft a 30-minute teaching plan in plain English. Provide a five-minute starter, twenty-minute activity and five-minute exit question. Include a remote alternative. No links, real names or grades.',
        prompt: template,
      });
      if (
        typeof result?.output !== 'string' ||
        !result.output.trim() ||
        result.output.length > 3600 ||
        /https?:|www\.|[<>]/i.test(result.output)
      )
        throw Error();
      edit(result.output.trim());
      say('AI draft ready. Verify accuracy and suitability before use.');
    } catch {
      say(
        'No verified AI draft was returned. Your existing plan is still available.',
      );
    } finally {
      lock.current = false;
      wait(false);
    }
  }
  return (
    <details className="mt-4 border-t pt-2">
      <summary className="cursor-pointer py-3 font-semibold">
        Prepare a 30-minute lab
      </summary>
      <div className="space-y-3">
        <label className="block text-sm">
          Practice topic
          <select
            className="mt-1 min-h-11 w-full rounded-lg border bg-background px-3"
            value={index}
            disabled={busy}
            onChange={(e) => {
              const i = Number(e.target.value);
              select(i);
              const [a, b, c, d] = lessons[kind][i];
              edit(
                [a, '5 min — ' + b, '20 min — ' + c, '5 min — ' + d].join(
                  '\n\n',
                ),
              );
              approve(false);
              say('');
            }}
          >
            {lessons[kind].map(([name], i) => (
              <option value={i} key={name}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-sm">
          Private working draft
          <textarea
            rows={8}
            maxLength={3600}
            disabled={busy}
            className="mt-1 w-full rounded-lg border bg-background p-3"
            value={draft}
            onChange={(e) => {
              edit(e.target.value);
              approve(false);
              say('');
            }}
          />
        </label>
        <p className="text-sm text-muted-foreground">
          Changing the topic replaces this draft. AI uses one coach request and
          sends only the original sample. Your edits, session title and class
          list stay out of the request. Copy a reviewed plan before leaving.
        </p>
        <Button
          type="button"
          variant="outline"
          className="min-h-11"
          disabled={busy || draft !== template}
          onClick={() => void generate()}
        >
          Draft an AI variation
        </Button>
        <label className="flex min-h-11 items-center gap-2 text-sm">
          <input
            type="checkbox"
            disabled={busy || !draft.trim()}
            checked={reviewed}
            onChange={(e) => approve(e.target.checked)}
          />
          I have checked the draft for this class
        </label>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            className="min-h-11"
            disabled={busy || !reviewed}
            onClick={() => {
              apply(title);
              say(
                'Title filled in. Review the title before opening the session.',
              );
            }}
          >
            Use topic as session title
          </Button>
          <Button
            type="button"
            variant="outline"
            className="min-h-11"
            disabled={busy || !reviewed}
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(draft);
                say('Plan copied.');
              } catch {
                say('Select the draft and copy it manually.');
              }
            }}
          >
            Copy plan
          </Button>
          <Button
            type="button"
            variant="outline"
            className="min-h-11"
            disabled={busy}
            onClick={() => {
              edit(template);
              approve(false);
              say('Original sample restored.');
            }}
          >
            Restore sample
          </Button>
        </div>
        <p role="status" className="text-sm">
          {status}
        </p>
      </div>
    </details>
  );
}
