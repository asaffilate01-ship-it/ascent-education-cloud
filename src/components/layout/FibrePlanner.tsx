import { useState } from "react";

const inputs = [
  ["StormFiber measured upload (Mbps)", ""],
  ["PTCL measured upload (Mbps)", ""],
  ["Simultaneous teaching feeds", "4"],
  ["Upload per feed (Mbps)", "5"],
  ["Other upload traffic (Mbps)", "10"],
] as const;

export function capacity(values: string[]) {
  const [storm, ptcl, feeds, each, other] = values.map((v) =>
    v.trim() ? Number(v) : NaN,
  );
  if (
    !Number.isInteger(feeds) ||
    feeds < 1 ||
    feeds > 500 ||
    !(each > 0) ||
    !(other >= 0) ||
    !Number.isFinite(each + other)
  )
    return null;
  const required = Math.ceil((feeds * each + other) * 1.25 * 10) / 10;
  const check = (v: number) =>
    !Number.isFinite(v) || v < 0
      ? "Not measured"
      : v >= required
        ? "Meets estimate"
        : "Below estimate";
  return {
    required,
    storm: check(storm),
    ptcl: check(ptcl),
    shared: storm >= 0 && ptcl >= 0 ? check(storm + ptcl) : "Not measured",
  };
}

export default function FibrePlanner() {
  const [values, setValues] = useState<string[]>(() => inputs.map((i) => i[1]));
  const result = capacity(values);
  return (
    <details className="rounded-xl border bg-background p-3 text-sm">
      <summary className="cursor-pointer py-2 font-semibold">
        Plan live classes during a fibre outage
      </summary>
      <p>
        Test each connection separately by Ethernet at a busy time. Use its
        measured upload speed. The example allows 25% above expected demand.
        Entries stay on this screen only.
      </p>
      <div className="my-3 grid gap-3 sm:grid-cols-2">
        {inputs.map(([name], i) => (
          <label key={name}>
            {name}
            <input
              type="number"
              inputMode={i === 2 ? "numeric" : "decimal"}
              step={i === 2 ? 1 : "any"}
              min={i === 2 ? 1 : 0}
              className="mt-1 block min-h-11 w-full rounded-md border bg-card px-3 text-base"
              value={values[i]}
              onChange={(e) => {
                const value = e.currentTarget.value;
                setValues((old) => old.map((v, j) => (j === i ? value : v)));
              }}
            />
          </label>
        ))}
      </div>
      <div aria-live="polite">
        {result ? (
          <>
            <strong>Estimated upload needed · {result.required} Mbps</strong>
            <dl className="my-3 grid gap-2 sm:grid-cols-3">
              {[
                ["Both links combined", result.shared],
                ["StormFiber alone", result.storm],
                ["PTCL alone", result.ptcl],
              ].map(([name, value]) => (
                <div key={name} className="rounded-lg bg-muted p-3">
                  <dt>{name}</dt>
                  <dd className="font-semibold">{value}</dd>
                </div>
              ))}
            </dl>
          </>
        ) : (
          <p>
            Enter 1–500 whole feeds, a positive rate per feed and zero or more
            Mbps of other traffic.
          </p>
        )}
      </div>
      <p>
        Combined capacity assumes separate connections can share traffic. A
        single call uses one route. Verify failover and LTE separately with a
        practice call before relying on them.
      </p>
    </details>
  );
}
