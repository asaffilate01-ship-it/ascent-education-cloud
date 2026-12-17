import { useRef, useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';

type Stroke = { ink: string; points: string };
const pens = [
  ['Navy', '#102d56'],
  ['Green', '#006448'],
  ['Red', '#b32035'],
] as const;
export default function TouchBoard({ notice }: { notice?: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const pointer = useRef<number | null>(null);
  const [ink, choose] = useState<string>(pens[0][1]);
  const [strokes, set] = useState<Stroke[]>([]);
  const [hidden, cover] = useState(false);
  const [finish, until] = useState(0);
  const [now, tick] = useState(Date.now);
  useEffect(() => {
    if (!finish) return;
    const timer = setInterval(() => tick(Date.now()), 500);
    return () => clearInterval(timer);
  }, [finish]);
  const left = Math.max(0, Math.ceil((finish - now) / 1000));
  function point(e: React.PointerEvent<SVGSVGElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    return (
      Math.round(((e.clientX - rect.left) * 1600) / rect.width) +
      ',' +
      Math.round(((e.clientY - rect.top) * 900) / rect.height)
    );
  }
  function reset() {
    set([]);
    cover(false);
    until(0);
    pointer.current = null;
  }
  const banner = notice && (
    <div
      role="status"
      className="break-words bg-primary px-5 py-3 text-xl font-bold text-primary-foreground"
    >
      {notice}
    </div>
  );
  return (
    <>
      {banner}
      <section className="rounded-xl bg-primary p-5 text-primary-foreground sm:flex sm:items-center sm:justify-between sm:gap-5">
        <div>
          <h2 className="text-2xl font-bold">Classroom board</h2>
          <p className="my-2">
            Write, set a timer or hide the board. Ending clears all notes on
            this device.
          </p>
        </div>
        <Button
          variant="secondary"
          className="min-h-14 px-6 text-lg"
          onClick={() => dialog.current?.showModal()}
        >
          Start board
        </Button>
      </section>
      <dialog
        ref={dialog}
        aria-label="Classroom board"
        className="fixed inset-0 m-0 h-dvh max-h-none w-screen max-w-none bg-background p-0 text-foreground backdrop:bg-background"
        onClose={reset}
        onCancel={(e) => {
          e.preventDefault();
          pointer.current = null;
          cover(true);
        }}
      >
        <div className="flex h-full flex-col">
          <div className="flex max-h-[45dvh] flex-wrap items-center gap-2 overflow-auto border-b p-3 [&_button]:min-h-14 [&_button]:text-base">
            {pens.map(([name, color]) => (
              <Button
                key={name}
                variant={ink === color ? 'default' : 'outline'}
                aria-pressed={ink === color}
                onClick={() => choose(color)}
              >
                <span
                  className="mr-2 size-5 rounded-full border border-white"
                  style={{ backgroundColor: color }}
                />
                {name}
              </Button>
            ))}
            <Button
              variant="outline"
              disabled={!strokes.length}
              onClick={() => set((v) => v.slice(0, -1))}
            >
              Undo
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                pointer.current = null;
                cover(!hidden);
              }}
            >
              {hidden ? 'Reveal' : 'Hide'}
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                tick(Date.now());
                until(finish ? 0 : Date.now() + 300000);
              }}
            >
              {finish ? 'Stop timer' : '5 min timer'}
            </Button>
            {finish > 0 && (
              <strong className="text-2xl tabular-nums">
                {left
                  ? Math.floor(left / 60) +
                    ':' +
                    String(left % 60).padStart(2, '0')
                  : 'Time up'}
              </strong>
            )}
            <Button
              className="ml-auto"
              onClick={() => {
                if (
                  !strokes.length ||
                  window.confirm('End this board and erase all notes?')
                )
                  dialog.current?.close();
              }}
            >
              End board
            </Button>
          </div>
          {banner}
          {hidden ? (
            <div className="grid flex-1 place-items-center bg-primary text-3xl font-bold text-primary-foreground">
              UniPathway
            </div>
          ) : (
            <svg
              aria-label="Drawing area"
              viewBox="0 0 1600 900"
              preserveAspectRatio="none"
              className="min-h-0 w-full flex-1 touch-none select-none bg-white"
              onPointerDown={(e) => {
                if (pointer.current !== null || e.button !== 0) return;
                e.currentTarget.setPointerCapture(e.pointerId);
                pointer.current = e.pointerId;
                const p = point(e);
                set((v) => [...v, { ink, points: p + ' ' + p }]);
              }}
              onPointerMove={(e) => {
                if (pointer.current !== e.pointerId) return;
                const p = point(e);
                set((v) => {
                  const last = v.at(-1);
                  return last
                    ? [
                        ...v.slice(0, -1),
                        { ...last, points: last.points + ' ' + p },
                      ]
                    : v;
                });
              }}
              onLostPointerCapture={(e) => {
                if (pointer.current === e.pointerId) pointer.current = null;
              }}
            >
              {strokes.map((s, i) => (
                <polyline
                  key={i}
                  fill="none"
                  stroke={s.ink}
                  strokeWidth={5}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  points={s.points}
                />
              ))}
            </svg>
          )}
        </div>
      </dialog>
    </>
  );
}
