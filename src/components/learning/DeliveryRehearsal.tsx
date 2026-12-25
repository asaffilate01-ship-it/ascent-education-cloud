import { useState } from 'react';
import { Button } from '@/components/ui/button';

const modes = ['Classroom', 'Online', 'Hybrid'] as const;
type Mode = (typeof modes)[number];
const steps = [
  {
    title: 'Check the display',
    room: 'Read the prompt from the back row and test the touch panel.',
    remote: 'Check the shared screen, captions and audio with a test participant.',
  },
  {
    title: 'Try a practice question',
    room: 'Collect one sample response using the board.',
    remote: 'Collect one sample response in the private test room.',
  },
  {
    title: 'Rehearse a disruption',
    room: 'Switch to the backup display and resume the same question.',
    remote: 'Reconnect a test participant and verify that the question is still visible.',
  },
  {
    title: 'Close the session',
    room: 'Clear the board and remove shared files.',
    remote: 'Stop sharing and check that the test meeting has ended.',
  },
];
export default function DeliveryRehearsal({
  record,
}: {
  record?: (result: string, reference: string) => void;
}) {
  const [mode, setMode] = useState<Mode>('Classroom');
  const [step, setStep] = useState(0);
  const [ref, setRef] = useState('');
  const [answer, setAnswer] = useState(0);
  const [room, setRoom] = useState(false),
    [online, setOnline] = useState(false);
  const current = steps[step];
  function go(index: number) {
    setStep(index);
    setRoom(false);
    setOnline(false);
    setRef('');
    if (index < 2) setAnswer(0);
  }
  return (
    <div className="min-w-0 space-y-4">
      <p>
        This is a private walkthrough. Use sample responses only. No meeting, stream, recording or
        attendance record starts here. Keep this staff screen private.
      </p>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Delivery mode">
        {modes.map((m) => (
          <Button
            type="button"
            key={m}
            aria-pressed={m === mode}
            variant={mode === m ? 'default' : 'outline'}
            onClick={() => {
              go(0);
              setMode(m);
            }}
          >
            {m}
          </Button>
        ))}
      </div>
      {current ? (
        <div className="space-y-3 rounded-xl border p-3">
          <h5 className="text-base font-bold">
            {step + 1} of {steps.length} · {current.title}
          </h5>
          {step === 1 && (
            <div className="space-y-3 rounded-xl bg-primary p-4 text-primary-foreground">
              <p className="text-xl font-bold">
                A 90-minute class starts at 09:00. When does it finish?
              </p>
              <div className="flex flex-wrap gap-3">
                {['10:00', '10:30', '11:00'].map((t, i) => (
                  <Button key={t} type="button" variant="secondary" onClick={() => setAnswer(i + 1)}>
                    {t}
                  </Button>
                ))}
              </div>
              {answer > 0 && (
                <p role="status">
                  {answer === 2
                    ? 'Correct. One hour and thirty minutes.'
                    : 'Try adding an hour, then another thirty minutes.'}
                </p>
              )}
            </div>
          )}
          {mode !== 'Online' && (
            <label className="flex min-h-11 items-center gap-3">
              <input type="checkbox" checked={room} onChange={(e) => setRoom(e.target.checked)} />
              Room · {current.room}
            </label>
          )}
          {mode !== 'Classroom' && (
            <label className="flex min-h-11 items-center gap-3">
              <input type="checkbox" checked={online} onChange={(e) => setOnline(e.target.checked)} />
              Online · {current.remote}
            </label>
          )}
          <Button
            type="button"
            disabled={
              (mode !== 'Online' && !room) ||
              (mode !== 'Classroom' && !online) ||
              (step === 1 && answer !== 2)
            }
            onClick={() => go(step + 1)}
          >
            Continue rehearsal
          </Button>
        </div>
      ) : (
        <div className="space-y-3">
          <p role="status">
            {mode} walkthrough complete. Device acceptance and authorisation remain pending.
          </p>
          {record && (
            <>
              <label className="block">
                Rehearsal reference
                <input
                  className="mt-1 block min-h-11 w-full rounded-lg border bg-background p-2"
                  maxLength={160}
                  value={ref}
                  onChange={(e) => setRef(e.target.value)}
                />
              </label>
              <Button
                type="button"
                disabled={ref.trim().length < 4}
                onClick={() => {
                  record(mode, ref);
                  setRef('');
                }}
              >
                Log rehearsal
              </Button>
            </>
          )}
          <Button type="button" variant="outline" onClick={() => go(0)}>
            Restart walkthrough
          </Button>
        </div>
      )}
    </div>
  );
}
