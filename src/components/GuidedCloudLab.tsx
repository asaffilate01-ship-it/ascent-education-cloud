import { useState } from "react";
import { Link } from "react-router-dom";

const tasks = [
  {
    service: "EC2", title: "Capacity at peak demand",
    prompt: "Each worker handles 24 requests per minute. Compare three workers with two. At what demand does the smaller pool fall behind?",
    input: "Requests per minute", choices: ["36", "48", "60", "72"],
    explain: (v: number) => "Unserved per minute with two workers: " + Math.max(0, Number([36,48,60,72][v])-48) + ". With three: 0.",
    evidence: "Show both calculations and explain when to release capacity.",
  },
  {
    service: "S3", title: "Private storage",
    prompt: "A protected report belongs to one class. All copies are encrypted. Compare the reader permissions.",
    input: "Who has read access?", choices: ["Assigned class", "All classes", "Nobody"],
    explain: (v: number) => ["Access matches this class.", "Other classes can read it too. Encryption does not narrow the grant.", "The intended learners cannot read the report."][v],
    evidence: "Describe one check for a permitted reader and one for a different cohort.",
  },
  {
    service: "CloudTrail and CloudWatch", title: "Investigate an incident",
    prompt: "A policy changed just before a spike in errors. Which evidence identifies an action, and which shows its possible impact?",
    input: "Available evidence", choices: ["Metrics", "Management events", "Both"],
    explain: (v: number) => ["The error trend is visible. The caller is unknown.", "The recorded change is visible. Its impact is unknown.", "The timeline is clearer. Cause still needs investigation."][v],
    evidence: "Give a timeline, an alternative explanation and one additional check.",
  },
  {
    service: "VPC", title: "Loss of a zone",
    prompt: "Two application servers normally share demand. Assume traffic can fail over and the data remains available. Zone A is lost.",
    input: "Placement", choices: ["Both in A", "One per zone", "Both in B"],
    explain: (v: number) => v + " of 2 servers remain. Check whether the remaining capacity meets demand.",
    evidence: "Sketch the two zones and repeat the exercise with zone B lost.",
  },
  {
    service: "RDS and SQS", title: "Pending work after a sale",
    prompt: "The database has recorded the orders. A separate queue holds 30 unsent receipts. Six new receipts arrive every minute.",
    input: "Receipts processed per minute", choices: ["4", "6", "9", "12"],
    explain: (v: number) => ["Backlog grows by two per minute.", "Backlog stays at 30.", "Backlog clears in ten minutes.", "Backlog clears in five minutes."][v],
    evidence: "Calculate the net rate. Explain why a delayed receipt need not mean a failed sale.",
  },
  {
    service: "AWS Budgets", title: "Spending warnings",
    prompt: "The training budget is 500 units. A warning is configured at 80%. Predict the balance and alert state.",
    input: "Spend in units", choices: ["350", "400", "475", "525"],
    explain: (v: number) => {
      const balance = 500 - [350,400,475,525][v];
      return (balance <= 100 ? "Warning due. " : "Below warning. ") +
        (balance < 0 ? -balance + " over budget." : balance + " remaining.");
    },
    evidence: "Identify who should investigate and why the warning cannot guarantee a spending cap.",
  },
];

export default function GuidedCloudLab({ room, review, reviewLabel }: {
  room: string; review: string; reviewLabel: string;
}) {
  const [index, select] = useState(0);
  const [attempts, update] = useState<Record<number, number>>({});
  const [visible, reveal] = useState(false);
  const task = tasks[index];
  const selection = attempts[index] ?? 0;
  const button = "inline-flex min-h-11 items-center rounded-xl border border-border px-4 py-2 text-sm font-semibold focus-visible:ring-2 focus-visible:ring-primary";
  function save() {
    const text = ["Cloud practice • classroom rehearsal", task.service, task.prompt,
      task.input + ": " + task.choices[selection], task.explain(selection),
      task.evidence, "My reasoning:", "", "No AWS session or assessed result."].join("\n\n");
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([text], {type:"text/plain;charset=utf-8"}));
    link.download = "cloud-exercise-" + (index+1) + ".txt";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 30000);
  }
  return (
    <details className="my-4 min-w-0 rounded-2xl border border-border bg-card p-4 text-card-foreground sm:p-6">
      <summary className="cursor-pointer py-2 text-lg font-semibold focus-visible:ring-2 focus-visible:ring-primary">
        AWS guided practice · six workshops
      </summary>
      <p className="my-3 text-sm">Join your lecturer or practise independently. These exercises use fictional data. Any live workspace requires a separate approved assignment.</p>
      <div className="flex flex-wrap gap-2">
        <Link className={button} to={room}>Live classroom</Link>
        <Link className={button} to={review}>{reviewLabel}</Link>
      </div>
      <label className="mt-5 block text-sm font-medium">Choose a practical
        <select className="mt-1 block min-h-11 w-full max-w-full rounded-xl border bg-background p-2 text-foreground"
          value={index} onChange={e=>{select(Number(e.target.value));reveal(false);}}>
          {tasks.map((item,n)=><option key={item.service} value={n}>{n+1}. {item.service}</option>)}
        </select>
      </label>
      <h3 className="mt-5 text-lg font-semibold">{task.title}</h3>
      <p className="my-2">{task.prompt}</p>
      <fieldset className="min-w-0 space-y-2">
        <legend className="text-sm font-semibold">{task.input}</legend>
        <div className="flex flex-wrap gap-2">
          {task.choices.map((option,n)=><button key={option} type="button" aria-pressed={selection===n}
            className={button+(selection===n?" bg-primary text-primary-foreground":"")}
            onClick={()=>{update(prev=>({...prev,[index]:n}));reveal(false);}}>{option}</button>)}
        </div>
      </fieldset>
      <button className={button+" mt-4"} type="button" onClick={()=>reveal(true)}>Check prediction</button>
      <div role="status" className="mt-3">
        {visible && <div className="space-y-3 rounded-xl bg-muted p-4">
          <p className="font-semibold">{task.explain(selection)}</p>
          <p>{task.evidence}</p>
          <button className={button} type="button" onClick={save}>Save worksheet</button>
          <p className="text-sm">Add your reasoning and submit through your assigned coursework. Saving only downloads a copy.</p>
        </div>}
      </div>
    </details>
  );
}
