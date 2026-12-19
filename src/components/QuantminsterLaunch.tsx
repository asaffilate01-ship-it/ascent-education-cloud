export default function QuantminsterLaunch() {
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
    </section>
  );
}
