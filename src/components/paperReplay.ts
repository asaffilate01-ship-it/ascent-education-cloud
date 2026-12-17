// Fictional, long-only, USD cents. Replay codes contain decisions only.
export const marks = [10000, 9700, 10200, 9300, 9950, 10400] as const;
export const startingCash = 1_000_000;
export const moves = ['B', 'H', 'S'] as const;
export type Move = typeof moves[number];

export function replay(path: string) {
  if (typeof path !== 'string' || path.length > marks.length - 1 || /[^BHS]/.test(path)) return null;
  let cash = startingCash, units = 0, fees = 0, peak = startingCash, drawdown = 0;
  const ledger: { move: Move; price: number; fee: number; equity: number }[] = [];
  for (const [index, action] of [...path].entries()) {
    const delta = action === 'B' ? 10 : action === 'S' ? -10 : 0;
    // A 10-cent half-spread per unit and a one-dollar fee per fill.
    const price = marks[index] + Math.sign(delta) * 10;
    const fee = delta === 0 ? 0 : 100;
    if (units + delta < 0 || units + delta > 30 || cash < delta * price + fee) return null;
    cash -= delta * price + fee;
    units += delta;
    fees += fee;
    const equity = cash + units * marks[index + 1];
    peak = Math.max(peak, equity);
    drawdown = Math.max(drawdown, peak - equity);
    ledger.push({ move: action as Move, price, fee, equity });
  }
  const mark = marks[path.length];
  const equity = cash + units * mark;
  return { cash, units, fees, equity, drawdown, mark, ledger, pnl: equity - startingCash };
}

export function readPracticeCode(code: string) {
  if (typeof code !== 'string' || code.length !== 9 || !code.startsWith('QM1-')) return null;
  const path = code.slice(4);
  return replay(path) ? path : null;
}
