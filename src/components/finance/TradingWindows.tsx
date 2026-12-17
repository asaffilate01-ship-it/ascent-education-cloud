import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Button } from '@/components/ui/button';

const titles = ['Market replay', 'Practice position', 'Trade journal'];
export default function TradingWindows({ panels }: { panels: ReactNode[] }) {
  const windows = useRef(new Map<number, Window>());
  const [targets, set] = useState<Record<number, HTMLElement>>({});
  const [error, fail] = useState('');
  useEffect(() => {
    const opened = windows.current;
    function clear() {
      opened.forEach((w) => w.close());
      opened.clear();
      set({});
    }
    window.addEventListener('pagehide', clear);
    return () => {
      window.removeEventListener('pagehide', clear);
      opened.forEach((w) => w.close());
      opened.clear();
    };
  }, []);
  function open(i: number) {
    fail('');
    const existing = windows.current.get(i);
    if (existing && !existing.closed) {
      existing.focus();
      return;
    }
    const popup = window.open('', '_blank', 'popup,width=1120,height=800');
    if (!popup) {
      fail(
        'Allow pop-ups for this site or use the single-screen exercise below.',
      );
      return;
    }
    popup.opener = null;
    const doc = popup.document;
    doc.title = titles[i] + ' · UniPathway practice';
    doc.documentElement.lang = 'en';
    doc.documentElement.className = document.documentElement.className;
    document
      .querySelectorAll('link[rel="stylesheet"],style')
      .forEach((node) => doc.head.append(node.cloneNode(true)));
    const target = doc.createElement('main');
    target.className =
      'min-h-screen bg-background text-foreground space-y-5 p-4 sm:p-8';
    doc.body.append(target);
    windows.current.set(i, popup);
    popup.addEventListener(
      'pagehide',
      () => {
        if (windows.current.get(i) !== popup) return;
        windows.current.delete(i);
        set((old) => {
          const next = { ...old };
          delete next[i];
          return next;
        });
      },
      { once: true },
    );
    set((old) => ({ ...old, [i]: target }));
  }
  return (
    <section
      aria-label="Trading display controls"
      className="space-y-3 rounded-xl border bg-card p-4"
    >
      <h3 className="font-semibold">One PC · three screens</h3>
      <p className="text-sm">
        Choose Extend in Windows. Open each view and move it to the matching
        screen. All three use this practice session. Keep this tab open. On a
        phone or laptop, use the exercise below.
      </p>
      <div className="flex flex-wrap gap-2">
        {titles.map((t, i) => (
          <Button
            className="min-h-11 h-auto whitespace-normal"
            variant="outline"
            type="button"
            key={t}
            onClick={() => open(i)}
          >
            {targets[i] ? 'Focus' : 'Open'} {i + 1} · {t}
          </Button>
        ))}
        {Object.keys(targets).length > 0 && (
          <Button
            className="min-h-11"
            type="button"
            onClick={() => {
              windows.current.forEach((w) => w.close());
              windows.current.clear();
              set({});
            }}
          >
            Close all views
          </Button>
        )}
      </div>
      {error && <p role="alert">{error}</p>}
      {titles.map(
        (t, i) =>
          targets[i] &&
          createPortal(
            <>
              <p className="font-bold text-primary">
                UniPathway · {i + 1} / 3 · Simulation only
              </p>
              {panels[i]}
            </>,
            targets[i],
            t,
          ),
      )}
    </section>
  );
}
