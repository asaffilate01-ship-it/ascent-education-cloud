import AcademyPractice from "./AcademyPractice";
import { useState } from "react";

export default function QuantminsterLaunch() {
  const [choice, answer] = useState("");
  return (
    <section
      aria-label="UniPathway and Quantminster Academy"
      className="my-5 flex flex-wrap items-center justify-between gap-4 rounded-2xl border bg-card p-5 text-card-foreground sm:p-6"
    >
      <div className="max-w-xl">
        <p className="text-xs font-bold uppercase tracking-widest text-primary">
          UniPathway × Quantminster Academy
        </p>
        <h2 className="mt-2 text-xl font-bold">Continue your market studies</h2>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          Open a released lesson, practise with fictional prices and prepare
          your explanation for tutor review. You need an approved UniPathway
          cohort and a separate Quantminster sign-in.
        </p>
      </div>
      <a
        className="inline-flex min-h-12 items-center rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground focus-visible:outline focus-visible:outline-2"
        href="https://quantminster.com/academy/learning?source=unipathway"
        target="_blank"
        rel="noopener noreferrer"
        referrerPolicy="no-referrer"
      >
        Open Academy <span className="sr-only">in a new tab</span>
        <span aria-hidden="true" className="ml-3">
          ↗
        </span>
      </a>
      <div className="w-full space-y-3 border-t pt-4 text-sm">
        <details>
          <summary className="cursor-pointer py-2 font-semibold">
            Try a one-minute paper exercise
          </summary>
          <p className="my-3">
            A fictional index rises 8 basis points. A simulated long position
            costs 2 basis points to enter and 3 to exit. What is the net change?
            One basis point equals 0.01%.
          </p>
          <div className="flex flex-wrap gap-2">
            {["8 bp", "3 bp", "6 bp"].map((value) => (
              <button
                type="button"
                key={value}
                aria-pressed={choice === value}
                className="min-h-11 rounded-lg border px-4 font-medium aria-pressed:bg-primary aria-pressed:text-primary-foreground"
                onClick={() => answer(value)}
              >
                {value}
              </button>
            ))}
          </div>
          <p className="mt-3" role="status">
            {choice === "3 bp"
              ? "Correct. Subtract both costs to get 3 bp, or 0.03%. If costs doubled, the result would be −2 bp."
              : choice === "6 bp"
                ? "You included the entry cost. Now deduct the exit cost."
                : choice
                  ? "That is the gross change. What did both transactions cost?"
                  : "Choose a result. This practice question carries no course credit."}
          </p>
        </details>
        <details>
          <summary className="cursor-pointer py-2 font-semibold">Practise prices, costs and interpretation</summary>
          <AcademyPractice subject="markets" />
        </details>
        <details>
          <summary className="cursor-pointer py-2 font-semibold">
            Having trouble opening your class?
          </summary>
          <ol className="list-decimal space-y-2 pl-5">
            <li>
              Open Academy in a new tab and sign in separately to Quantminster.
              If the tab fails to load, try again later.
            </li>
            <li>
              Check the institution name and your assigned cohort. Clear
              timetable filters to see sessions awaiting release.
            </li>
            <li>
              If your cohort is missing, ask your tutor to check your
              assignment. Never provide a broker password, pairing code or
              payment to open a class.
            </li>
          </ol>
        </details>
      </div>
    </section>
  );
}
