import { feeLabel, type Rates } from '@/lib/studentFees';
import { Check, MapPin, Monitor } from 'lucide-react';
import { formatPkr, type FeeMode } from '@/lib/januaryFees';
import { tradingPrice } from '@/lib/courseCampaigns';

export function FeeWindows({ rates, mode, onChoose }: {
  rates: Rates; mode: FeeMode; onChoose: (m: FeeMode) => void;
}) {
  const { band, tradingId } = rates;
  const unassigned = tradingId === 'foundation';
  const difference = band && band.centre - band.online;
  return <div>
    <div role="group" aria-label="Choose how to study for this enquiry"
      className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,8.5rem),1fr))] gap-2">
      {(['online', 'centre'] as const).map(m => {
        const Icon = m === 'online' ? Monitor : MapPin;
        const price = unassigned ? 'Ask for fees' : feeLabel(rates, m);
        return <button key={m} type="button" aria-pressed={mode === m} onClick={() => onChoose(m)}
          className="flex min-h-24 min-w-0 flex-col gap-2 rounded-xl border bg-background p-3 text-left focus-visible:ring-2 focus-visible:ring-ring aria-pressed:border-primary aria-pressed:bg-secondary aria-pressed:ring-1 aria-pressed:ring-primary">
          <span className="flex w-full items-center gap-1.5 text-xs font-bold">
            <Icon className="size-4 shrink-0" aria-hidden/>{m === 'online' ? 'Online' : 'In class · Jhelum'}
            {mode === m && <Check className="ml-auto size-4 shrink-0" aria-hidden/>}
          </span>
          <span className="mt-auto text-base font-bold tabular-nums tracking-tight text-primary">
            {band ? formatPkr(band[m]) : price === 'Ask for fees' ? 'On request' : price}
          </span>
        </button>;
      })}
    </div>
    {band ? <p className="mt-3 text-sm">Per {band.unit}
      {!!difference && difference > 0 && <span className="block font-semibold text-success">Online costs {formatPkr(difference)} less</span>}
    </p> : <p className="mt-3 text-sm text-muted-foreground">
      {unassigned && <strong>{tradingPrice('foundation', mode)}. </strong>}
      {unassigned || feeLabel(rates, mode) === 'Ask for fees'
        ? 'Ask admissions which formats are available and what each costs.'
        : 'Proposed course fee. Confirm dates and availability.'}
    </p>}
  </div>;
}
