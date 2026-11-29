import {lazy, Suspense, useState} from 'react';
import ErrorBoundary from '@/components/ErrorBoundary';
import {Button} from '@/components/ui/button';

/** The optional guide owns this load and recovery; course discovery stays usable. */
export default function DeferredStudyCalculator() {
  const [attempt, setAttempt] = useState(() => ({
    id: 0,
    Calculator: lazy(() => import('@/components/StudySavingsCalculator')),
  }));
  const {Calculator} = attempt;
  const retry = () => setAttempt(current => ({
    id: current.id + 1,
    Calculator: lazy(() => import('@/components/StudySavingsCalculator')),
  }));

  return <ErrorBoundary key={attempt.id} fallback={
    <section aria-label="Study cost comparison" role="alert" className="space-y-3 rounded-xl border bg-card p-4 sm:p-5">
      <h2 className="text-lg font-semibold">Study cost comparison unavailable</h2>
      <p className="text-sm text-muted-foreground">The comparison could not be loaded. Your course search is still available. Check your connection and try again.</p>
      <Button type="button" variant="outline" onClick={retry}>Retry cost comparison</Button>
    </section>
  }>
    <Suspense fallback={<div role="status" className="rounded-xl border bg-card p-4 text-sm text-muted-foreground sm:p-5">Loading study cost comparison…</div>}>
      <Calculator />
    </Suspense>
  </ErrorBoundary>;
}
