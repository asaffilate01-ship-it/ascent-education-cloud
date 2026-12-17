import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { tuitionSubjects } from '@/lib/launchPhases';
import { callCoach } from '@/lib/labs/labApi';
const bank: Record<string, string[][]> = {
  Mathematics: [
    ['Solve 3x + 4 = 19.', '5', '7', 'Subtract 4, then divide by 3.'],
    ['Increase 80 by 15%.', '92', '95', 'Add 12 to the original value.'],
  ],
  Physics: [
    [
      'A 2 kg mass accelerates at 3 m/s². Find the resultant force.',
      '6 N',
      '1.5 N',
      'Multiply mass by acceleration.',
    ],
    [
      'A runner covers 120 m in 20 s. Find average speed.',
      '6 m/s',
      '2400 m/s',
      'Divide total distance by elapsed time.',
    ],
  ],
  Chemistry: [
    [
      'Which particle count identifies an element?',
      'Protons',
      'Neutrons',
      'Atomic number counts protons.',
    ],
    [
      'What does a neutral atom gain to become a negative ion?',
      'Electrons',
      'Protons',
      'Each added electron carries a negative charge.',
    ],
  ],
  Biology: [
    [
      'Where does photosynthesis occur in a typical leaf cell?',
      'Chloroplast',
      'Nucleus',
      'Chlorophyll in chloroplasts absorbs light.',
    ],
    [
      'Which vessels carry water up a plant?',
      'Xylem',
      'Phloem',
      'Xylem transports water and mineral ions.',
    ],
  ],
  English: [
    [
      'Choose the correct sentence.',
      'Each student has a book.',
      'Each student have a book.',
      'Each takes a singular verb.',
    ],
    [
      'Which phrase introduces a contrast?',
      'However',
      'Therefore',
      'Therefore introduces a consequence.',
    ],
  ],
  'Computer Science': [
    [
      'How many values are in a byte of eight bits?',
      '256',
      '128',
      'Eight binary choices give 2 to the power of 8 values.',
    ],
    [
      'Which structure uses first in, first out?',
      'Queue',
      'Stack',
      'The first item added leaves first in a queue.',
    ],
  ],
  ICT: [
    [
      'Which spreadsheet reference stays fixed when copied?',
      '$A$1',
      'A1',
      'Dollar signs anchor the row and column.',
    ],
    [
      'Which file stores tabular data as plain text?',
      'CSV',
      'PNG',
      'CSV stores rows with delimited values.',
    ],
  ],
  Accounting: [
    [
      'Assets are 80 and liabilities are 30. Find equity.',
      '50',
      '110',
      'Subtract liabilities from assets.',
    ],
    [
      'A cash sale increases which asset?',
      'Cash',
      'Receivables',
      'The payment is received immediately.',
    ],
  ],
  'Business Studies': [
    [
      'Sales are 500 and all costs are 350. Find profit.',
      '150',
      '850',
      'Profit equals revenue less total costs.',
    ],
    [
      'Which is primary research?',
      'Interviewing customers',
      'Reading an industry report',
      'Interviews collect new data directly.',
    ],
  ],
  Economics: [
    [
      'What is the next best alternative forgone?',
      'Opportunity cost',
      'Fixed cost',
      'Choosing one option can mean giving up another.',
    ],
    [
      'What usually happens to quantity demanded as price rises, other things equal?',
      'Falls',
      'Rises',
      'The demand curve generally slopes down.',
    ],
  ],
  Commerce: [
    [
      'Who usually sells directly to the final consumer?',
      'Retailer',
      'Wholesaler',
      'Retailers sell to final consumers.',
    ],
    [
      'Which document requests payment from a customer?',
      'Invoice',
      'Receipt',
      'A receipt records payment already made.',
    ],
  ],
};
export default function RevisionCheck({
  subjects = tuitionSubjects,
  coach = false,
}: {
  subjects?: string[];
  coach?: boolean;
}) {
  const [subject, select] = useState(subjects[0]);
  return (
    <section className="space-y-4 rounded-2xl border bg-card p-5 sm:p-7">
      <p className="text-label text-muted-foreground">Independent practice</p>
      <h2 className="text-2xl font-bold">Find a revision priority</h2>
      <p className="text-sm text-muted-foreground">
        Two starter questions, followed by a study plan. This private check has
        no effect on admission or marks.
      </p>
      <label className="block font-medium">
        Practice subject
        <select
          className="mt-2 min-h-12 w-full rounded-lg border bg-background px-3"
          value={subject}
          onChange={(e) => select(e.target.value)}
        >
          {subjects.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </label>
      <Round key={subject} subject={subject} coach={coach} />
    </section>
  );
}
function Round({ subject, coach }: { subject: string; coach: boolean }) {
  const [answers, set] = useState<boolean[]>([]),
    [hint, show] = useState('');
  const [busy, wait] = useState(false);
  const [reverse, flip] = useState(() => Math.random() < 0.5);
  const questions = bank[subject];
  const i = answers.length,
    missed = questions.filter((_, j) => answers[j] === false);
  const q = questions[i];
  const reset = () => {
    flip(!reverse);
    set([]);
    show('');
  };
  async function extra() {
    wait(true);
    try {
      const result = await callCoach<{ output: string }>({
        action: 'playground',
        system:
          'Write one original short practice exercise in English with an Urdu hint. No URLs, personal advice, marks or predictions.',
        prompt: subject + ' practice based on this example: ' + questions[0][0],
      });
      if (
        typeof result.output !== 'string' ||
        !result.output.trim() ||
        result.output.length > 1100 ||
        /https?:|www\.|[<>]/i.test(result.output)
      )
        throw Error();
      show(result.output);
    } catch {
      show('The coach is unavailable. Your revision plan is still here.');
    } finally {
      wait(false);
    }
  }
  return (
    <div className="space-y-3" aria-live="polite">
      {q ? (
        <>
          <span className="text-sm">Question {i + 1} of 2</span>
          <p className="font-semibold">{q[0]}</p>
          <div className="grid gap-3 sm:grid-cols-2">
            {((i === 0) === reverse ? [2, 1] : [1, 2]).map((j) => (
              <Button
                type="button"
                variant="outline"
                className="h-auto min-h-12 whitespace-normal"
                key={q[j]}
                onClick={() => set([...answers, j === 1])}
              >
                {q[j]}
              </Button>
            ))}
          </div>
        </>
      ) : (
        <>
          <h3 className="font-bold">
            {2 - missed.length} of 2 correct ·{' '}
            {missed.length ? 'Review the method' : 'Try a timed question'}
          </h3>
          {questions.map((question, j) => (
            <div key={j} className="border-l-2 border-primary pl-3 text-sm">
              <strong>
                {answers[j] ? 'Correct' : 'Review'} · {question[1]}
              </strong>
              <p>{question[3]}</p>
            </div>
          ))}
          <ol className="list-inside list-decimal space-y-2 text-sm">
            <li>
              Today ·{' '}
              {missed.length
                ? 'Practise this step again. ' + missed[0][3]
                : 'Explain your reasoning without notes.'}
            </li>
            <li>
              In two days · solve a new {subject} question in five minutes.
            </li>
            <li>
              This weekend · ask your tutor to check your answer against the
              marking guide.
            </li>
          </ol>
          {coach && (
            <div>
              <p className="text-sm">
                Only the subject and a fixed example go to the AI coach. Check
                its suggestions with your tutor.
              </p>
              <Button
                disabled={busy || !!hint}
                className="mt-2 h-auto min-h-11 whitespace-normal"
                onClick={() => void extra()}
              >
                {busy ? 'Preparing…' : 'Generate another exercise'}
              </Button>
              <p dir="auto" className="whitespace-pre-wrap break-words">
                {hint}
              </p>
            </div>
          )}
          <Button disabled={busy} variant="outline" onClick={reset}>
            Repeat practice
          </Button>
        </>
      )}
    </div>
  );
}
