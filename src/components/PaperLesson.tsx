import { useState } from 'react';
import { moves, readPracticeCode, replay, startingCash, type Move } from './paperReplay';

const usd = (cents: number) => (cents / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD' });
const labels = { B: 'Buy 10', H: 'Hold', S: 'Sell 10' };
const button = 'min-h-11 rounded-lg border border-border px-4 py-2 text-sm font-semibold hover:bg-muted focus-visible:outline focus-visible:outline-2 disabled:opacity-50';

export default function PaperLesson() {
  const [path, setPath] = useState('');
  const [code, setCode] = useState('');
  const [review, setReview] = useState(false);
  const [error, setError] = useState(false);
  const state = replay(path);
  if (!state) return null;
  const finished = path.length === 5;
  function decide(move: Move) {
    setPath(previous => replay(previous + move) ? previous + move : previous);
  }
  function reset() {
    setPath(''); setReview(false); setCode(''); setError(false);
  }
  return <details className="my-4 min-w-0 rounded-xl border border-border bg-card p-4 text-card-foreground">
    <summary className="cursor-pointer text-base font-semibold">Quantminster Academy · $10,000 practice challenge</summary>
    <p className="mt-3 text-sm">Fictional market · 5 decisions · no real money. Try to limit your largest fall from a previous account high to $150. Each trade costs $1 plus 10¢ per unit either side of the displayed price. Hold up to 30 units.</p>
    <p className="mt-3 text-sm">Leaving this page clears the exercise. It never submits a trade, attendance record or grade.</p>
    <div aria-live="polite" aria-atomic="true" className="my-4">
      <h3 className="font-semibold">{review ? 'Replay review' : finished ? 'Challenge complete' : 'Decision ' + (path.length + 1) + ' of 5'} · {usd(state.mark)} per unit</h3>
      <dl className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {Object.entries({ Cash: usd(state.cash), Units: state.units, Equity: usd(state.equity), 'Profit / loss': usd(state.pnl), 'Largest fall': usd(state.drawdown), Fees: usd(state.fees) }).map(([name,value]) =>
          <div key={name} className="min-w-0 rounded-lg bg-muted p-3"><dt className="text-xs">{name}</dt><dd className="break-words font-semibold tabular-nums">{value}</dd></div>)}
      </dl>
      <p className="mt-2 text-sm">{state.units === 0 ? 'No units to sell.' : state.units === 30 ? 'Position limit reached.' : 'A $1 price drop would reduce equity by ' + usd(state.units * 100) + '.'}</p>
    </div>
    {!finished && <div className="flex flex-wrap gap-2">{moves.map(move =>
      <button type="button" key={move} className={button} disabled={!replay(path + move)} onClick={() => decide(move)}>{labels[move]}</button>)}</div>}
    {path && <ol className="my-3 list-inside list-decimal space-y-1 text-sm">
      {state.ledger.map((entry,index) => <li key={index}>{labels[entry.move]}{entry.fee ? ' at ' + usd(entry.price) : ''} · next equity {usd(entry.equity)}</li>)}
    </ol>}
    {finished && <div className="my-3 rounded-lg border border-border p-3 text-sm">
      <p className="font-semibold">Practice code <code>QM1-{path}</code></p>
      <p>{state.drawdown > 15000 ? 'Risk target exceeded. Which earlier decision could have reduced exposure?' : 'Risk target met. Compare your result with keeping all ' + usd(startingCash) + ' in cash.'}</p>
      <p className="mt-2">Explain how fees and the spread affected your result. Open units are valued at the final displayed price before exit costs.</p>
      <p className="mt-2">Share only this code with your tutor to replay the decisions. It cannot prove identity, attendance or course completion.</p>
    </div>}
    {path && <button className={button} type="button" onClick={reset}>Reset challenge</button>}
    {(!path || finished) && <div className="mt-4 border-t border-border pt-3">
      <label className="block text-sm font-medium">Review a learner’s practice code
        <input className="my-2 block min-h-11 w-full max-w-xs rounded-md border border-border bg-background px-3" autoComplete="off" maxLength={16} placeholder="QM1-BHSHH" value={code} onChange={event => { setCode(event.target.value); setError(false); }}/>
      </label>
      <button type="button" className={button} onClick={() => {
        const next = readPracticeCode(code.trim().toUpperCase());
        if (!next) { setError(true); return; }
        setPath(next); setError(false); setReview(true); setCode('');
      }}>Review decisions</button>
      {error && <p role="alert" className="mt-2 text-sm">Invalid code or impossible trade. Check the five decisions after QM1-.</p>}
    </div>}
  </details>;
}
