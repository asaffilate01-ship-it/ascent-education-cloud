import {lazy, Suspense} from 'react';
import ErrorBoundary from '@/components/ErrorBoundary';
import {Button} from '@/components/ui/button';

const Calculator = lazy(() => import('@/components/StudySavingsCalculator'));

/** The optional guide owns this load and recovery; course discovery stays usable. */
export default function DeferredStudyCalculator() {
  const reload = () => {
    const target = new URL(window.location.href);
    target.hash = 'study-costs';
    window.history.replaceState(window.history.state, '', target);
    // A new document can recover an import rejection cached by the browser.
    window.location.reload();
  };

  return <ErrorBoundary fallback={
    <section aria-label="Study cost comparison" role="alert" className="space-y-3 rounded-xl border bg-card p-4 sm:p-5">
      <h2 className="text-lg font-semibold">Study cost comparison unavailable</h2>
      <p className="text-sm text-muted-foreground">The comparison could not be loaded. Your course search is still available. Check your connection, then reload to try again. Your search and category will be kept.</p>
      <Button type="button" variant="outline" onClick={reload}>Reload cost comparison</Button>
    </section>
  }>
    <Suspense fallback={<div role="status" className="rounded-xl border bg-card p-4 text-sm text-muted-foreground sm:p-5">Loading study cost comparison…</div>}>
      <Calculator />
    </Suspense>
  </ErrorBoundary>;
}
