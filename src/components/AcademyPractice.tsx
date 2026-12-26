import { useRef, useState } from "react";
import { CheckCircle2, RotateCcw } from "lucide-react";
const exercises = {
  aviation: [
    {
      title: "Read the departures board",
      prompt:
        "The fictional flight UP42 moves from 14:35 to 15:20 on the same day. How long is the delay?",
      options: ["35 minutes", "45 minutes", "85 minutes"],
      correct: 1,
      why: "There are 25 minutes until 15:00 and another 20 until 15:20.",
    },
    {
      title: "Compare two updates",
      prompt:
        "The board now shows UP42 at 15:20 from B7 and UP24 at 15:10 from B2. Which details belong to UP42?",
      options: ["15:10 · B7", "15:10 · B2", "15:20 · B7"],
      correct: 2,
      why: "Match the complete flight number first, then read the time and gate from that row.",
    },
    {
      title: "Write a passenger update",
      prompt:
        "UP42 is delayed. No reason has been confirmed. Which message states only what the board shows?",
      options: [
        "UP42 is now shown at 15:20 from B7.",
        "Weather has delayed UP42.",
        "UP42 will definitely depart at 15:20.",
      ],
      correct: 0,
      why: "The board gives an updated time and gate. It gives neither a cause nor a guarantee.",
    },
  ],
  markets: [
    {
      title: "Read a fictional price",
      prompt:
        "A paper index starts at 200 and closes at 206. What is its percentage change?",
      options: ["+6%", "+3%", "+2%"],
      correct: 1,
      why: "Divide the 6-point gain by the starting value of 200, then multiply by 100.",
    },
    {
      title: "Count both costs",
      prompt:
        "A fictional exercise gains 6 points before entry and exit costs of 2 points each. How many points remain?",
      options: ["2 points", "4 points", "6 points"],
      correct: 0,
      why: "Subtract the two separate costs. Six minus two minus two leaves two points.",
    },
    {
      title: "Explain a result",
      prompt:
        "One paper exercise ended with a gain. Which conclusion is supported?",
      options: [
        "All costs were zero.",
        "The next exercise will gain too.",
        "This exercise gained after costs.",
      ],
      correct: 2,
      why: "One simulated observation describes that exercise only.",
    },
  ],
};
export default function AcademyPractice({
  subject,
}: {
  subject: keyof typeof exercises;
}) {
  const tasks = exercises[subject];
  const [index, setIndex] = useState(0),
    [answer, setAnswer] = useState<number | null>(null);
  const [retry,record]=useState<number[]>([]);
  const heading = useRef<HTMLHeadingElement>(null);
  const task = tasks[index],
    passed = answer === task?.correct;
  function go(next: number) {
    if(next===0)record([]);
    setAnswer(null);
    setIndex(next);
    heading.current?.focus();
  }
  return (
    <section
      aria-label="Practice activity"
      className="mx-auto my-5 max-w-3xl rounded-2xl border bg-card p-4 text-card-foreground shadow-sm sm:p-7"
    >
      <div className="mb-3 flex gap-2" aria-hidden>
        {tasks.map((t, i) => (
          <div
            key={t.title}
            className={
              "h-1.5 flex-1 rounded-full " +
              (i < index || (i === index && passed)
                ? "bg-emerald-600"
                : i === index
                  ? "bg-primary"
                  : "bg-muted")
            }
          />
        ))}
      </div>
      <p className="text-sm text-muted-foreground">
        {task
          ? "Exercise " + (index + 1) + " of " + tasks.length
          : "All exercises complete"}{" "}
        · Fictional practice only
      </p>
      <h2 ref={heading} tabIndex={-1} className="my-2 text-xl font-bold">
        {task?.title ?? "You completed the practice set"}
      </h2>
      {!task&&<div className="my-4 space-y-2">
        <p className="font-semibold">Correct without a retry · {tasks.length-retry.length} of {tasks.length}</p>
        {retry.map(i=><div key={i} className="rounded-lg border p-3 text-sm"><strong>{tasks[i].title}</strong><p>{tasks[i].why}</p></div>)}
        <p>{subject==='aviation'?'Try writing a concise passenger update from the final board.':'Keep a practice journal of the fictional prices, costs and assumptions.'}</p>
      </div>}
      {task ? (
        <>
          <p className="mb-4">{task.prompt}</p>
          <div className="grid gap-2">
            {task.options.map((option, i) => (
              <button
                key={option}
                type="button"
                className="min-h-12 rounded-xl border px-4 py-3 text-left font-medium hover:bg-muted focus-visible:ring-2 focus-visible:ring-primary aria-pressed:border-primary aria-pressed:bg-primary/10"
                aria-pressed={i === answer}
                onClick={() => {
                  if(i!==task.correct&&!retry.includes(index))record([...retry,index]);
                  setAnswer(i);
                }}
              >
                {option}
              </button>
            ))}
          </div>
          <div role="status">
            {answer !== null && (
              <p className="my-4 rounded-xl bg-muted p-3">
                <strong>{passed ? "Correct. " : "Try again. "}</strong>
                {task.why}
              </p>
            )}
          </div>
          {passed && (
            <button
              type="button"
              className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-primary px-5 font-semibold text-primary-foreground"
              onClick={() => go(index + 1)}
            >
              <CheckCircle2 size={18} aria-hidden />
              {index === tasks.length - 1 ? "Finish practice" : "Next exercise"}
            </button>
          )}
        </>
      ) : (
        <button
          type="button"
          className="inline-flex min-h-12 items-center gap-2 font-semibold underline"
          onClick={() => go(0)}
        >
          <RotateCcw aria-hidden size={18} />
          Start again
        </button>
      )}
      <p className="mt-4 text-sm text-muted-foreground">
        Progress stays on this page. This activity carries no course credit.
      </p>
    </section>
  );
}
