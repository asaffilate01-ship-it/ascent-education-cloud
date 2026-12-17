import { useState, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { callCoach } from '@/lib/labs/labApi';

const rounds = {
  tech: [
    [
      'Python',
      'What is the final value of sum([2, 4, 6])?',
      ['6', '12', '24'],
      1,
      'Add each value once.',
      'Try running totals of 2, then 6, then 12.',
    ],
    [
      'SQL',
      'Which condition includes four units but excludes five?',
      ['units < 5', 'units <= 5', 'units > 4'],
      0,
      'Test the boundary value first.',
      'The strict less-than comparison excludes equality.',
    ],
    [
      'Checking AI',
      'A summary gives a date absent from the source. What should you do?',
      ['Trust it', 'Publish it', 'Flag it for verification'],
      2,
      'Locate direct support in the original.',
      'Check the date against independent evidence before using it.',
    ],
  ],
  language: [
    [
      'Speaking',
      'Which answer supports an opinion with a reason?',
      [
        'I prefer mornings because I can focus.',
        'Mornings.',
        'I prefer mornings.',
      ],
      0,
      'Look for a link between a preference and its cause.',
      'Because connects the preference with the reason.',
    ],
    [
      'Listening preparation',
      '“We used to start at six. From today it’s seven.” When is the next start?',
      ['Six', 'Seven', 'Eight'],
      1,
      'Listen for a change in time.',
      'From today introduces the revised time.',
    ],
    [
      'Discussion',
      'Which reply disagrees politely?',
      [
        'Obviously wrong.',
        'Stop talking.',
        'I see your point, but I read it differently.',
      ],
      2,
      'Acknowledge the other view first.',
      'Recognising the other view leaves room for discussion.',
    ],
  ],
  trading: [
    [
      'Simulation',
      'A practice account holds 4 units at 25 points each. What is the total value?',
      ['29', '100', '21'],
      1,
      'Multiply quantity by the unit price.',
      'Four groups of 25 make 100 points.',
    ],
    [
      'Paper orders',
      'A practice order is cancelled before any fill. How many units were traded?',
      ['Zero', 'One', 'All requested units'],
      0,
      'Check the filled quantity.',
      'An order request alone does not record an exchange.',
    ],
    [
      'Reading a chart',
      'An index rises from 80 to 100. What is the percentage increase?',
      ['20%', '80%', '25%'],
      2,
      'Divide the change by the original level.',
      'The change of 20 divided by 80 equals 0.25.',
    ],
  ],
} as const;
type Topic = keyof typeof rounds;
export default function PracticeRound({ topic }: { topic: Topic }) {
  const [step, move] = useState(0),
    [retry, queue] = useState<number[]>([]);
  const list = rounds[topic];
  const index = step < list.length ? step : retry[step - list.length];
  const item = list[index];
  const [missed, miss] = useState(false),
    [done, finish] = useState(false);
  const [hint, show] = useState(''),
    [busy, setBusy] = useState(false);
  const request = useRef(0);
  const reset = () => {
    request.current++;
    show('');
    setBusy(false);
    miss(false);
    finish(false);
  };
  async function explain() {
    const ticket = ++request.current;
    setBusy(true);
    try {
      const response = await callCoach<{ output: string }>({
        action: 'playground',
        system:
          'Give one concise study hint in English and Urdu. No URLs, grades or personal advice. Avoid giving the answer.',
        prompt: item[1] + ' ' + item[4],
      });
      if (
        typeof response?.output !== 'string' ||
        !response.output.trim() ||
        response.output.length > 900 ||
        /https?:|www\.|[<>]/i.test(response.output)
      )
        throw Error();
      if (request.current === ticket) show(response.output.trim());
    } catch {
      if (request.current === ticket)
        show('Extra hint unavailable. Use the practice tip above.');
    } finally {
      if (request.current === ticket) setBusy(false);
    }
  }
  return (
    <details className="mb-4 rounded-xl border bg-card p-4">
      <summary className="min-h-11 cursor-pointer py-2 font-semibold">
        Quick practice · three questions
      </summary>
      <p className="mb-3 text-sm text-muted-foreground">
        Ungraded. Missed questions return once for review. Progress stays on
        this page.
      </p>
      {item ? (
        <div className="space-y-3">
          <progress
            aria-label="Questions completed"
            className="w-full accent-primary"
            max={list.length + retry.length}
            value={step}
          />
          <h2 aria-live="polite" className="font-semibold">
            {step >= list.length ? 'Review' : step + 1 + ' of 3'} · {item[0]}
          </h2>
          <p>{item[1]}</p>
          <div className="grid gap-2 sm:grid-cols-3">
            {item[2].map((option, i) => (
              <Button
                variant="outline"
                key={option}
                type="button"
                disabled={done}
                className="h-auto min-h-11 whitespace-normal"
                onClick={() => {
                  if (i === item[3]) {
                    finish(true);
                    request.current++;
                    setBusy(false);
                    show('');
                  } else {
                    if (!missed && step < list.length) queue([...retry, index]);
                    miss(true);
                  }
                }}
              >
                {option}
              </Button>
            ))}
          </div>
          <p role="status">
            {done
              ? 'Correct. ' + item[5]
              : missed
                ? 'Try again. ' + item[4]
                : ''}
          </p>
          {done ? (
            <Button
              type="button"
              onClick={() => {
                reset();
                move(step + 1);
              }}
            >
              Continue practice
            </Button>
          ) : (
            missed &&
            topic !== 'trading' && (
              <div className="space-y-2 text-sm">
                <p>
                  Optional AI uses only the example and its tip. Check its
                  explanation with a tutor.
                </p>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => void explain()}
                  disabled={busy || !!hint}
                >
                  {busy ? 'Preparing…' : 'Get an English and Urdu hint'}
                </Button>
                {hint && (
                  <p
                    dir="auto"
                    className="whitespace-pre-wrap break-words"
                    role="status"
                  >
                    {hint}
                  </p>
                )}
              </div>
            )
          )}
        </div>
      ) : (
        <p role="status">
          Practice complete. {3 - retry.length} of 3 correct on the first try.{' '}
          {retry.length} reviewed. Explain one answer to a partner.
        </p>
      )}
      <Button
        type="button"
        variant="ghost"
        onClick={() => {
          reset();
          move(0);
          queue([]);
        }}
      >
        Restart practice
      </Button>
    </details>
  );
}
