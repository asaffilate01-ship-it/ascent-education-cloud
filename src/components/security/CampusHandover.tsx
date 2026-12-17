import { useState } from 'react';
import { Button } from '@/components/ui/button';
import type choices from '../../../scripts/campus/choices.json';

type Plan = Record<keyof typeof choices, number>;
type Outcome = 'Pending' | 'Passed' | 'Failed';
function checksFor(plan: Plan) {
  const cloud = !!(plan.monitor || plan.radius || plan.omada || plan.video);
  return [
    [
      'Access',
      'Confirm the restricted camera grants and session check. Deny a revoked account and a user at another centre.',
    ],
    [
      'Internet',
      'With a technician present, test each WAN separately, then both paths and failover during a test call. Restore both links.',
    ],
    ...(cloud
      ? [
          [
            'Tunnel',
            'Confirm private controller routes after WAN failover and deny guest access to the VPN.',
          ],
        ]
      : []),
    [
      'Wi-Fi',
      'Move between access points. Confirm a student cannot discover peers on either AP, cast to screens or reach the DVR.',
    ],
    [
      'Staff',
      'Confirm a staff device cannot discover or reach the admin laptop or infrastructure consoles.',
    ],
    [
      'Device limit',
      'Test one staff and one student login. Admit two devices, deny a third and test reconnection after sign-out.',
    ],
    [
      'Guest',
      'Verify internet-only access, disconnection after 90 minutes and fresh sign-in. Check the expiry event.',
    ],
    [
      'Recorder',
      'Check all 16 channels against the on-site DVR. Test a permitted guard, an unassigned account and a revoked viewer. Verify the audit log.',
    ],
    [
      'Trading',
      plan.desk
        ? 'Check three independent PCs and sessions.'
        : 'On one PC extend three 4K outputs, test all touch corners and restart. Repeat while recording.',
    ],
    [
      'Remote class',
      'Join from outside the centre. Check voice, a help request, tutor response and end of access after the class.',
    ],
    [
      'Recording',
      plan.recording
        ? 'Review a private draft with audio. Confirm learners cannot open it until release. Verify revocation.'
        : 'Replay the local OBS file and check audio, legibility and private folder permissions.',
    ],
    [
      'Continuity',
      'Restore a test backup in isolation and confirm the previous configuration can be recovered.',
    ],
  ];
}
export default function CampusHandover({ plan }: { plan: Plan }) {
  const checks = checksFor(plan);
  const [results, set] = useState<Record<string, Outcome>>({});
  const rows = checks.map(([test, procedure]) => ({
    test,
    procedure,
    result: results[test] ?? 'Pending',
  }));
  const passed = rows.filter((r) => r.result === 'Passed').length;
  const failed = rows.filter((r) => r.result === 'Failed').length;
  const report = {
    type: 'Manual technician observations',
    version: 1,
    plan,
    rows,
  };
  return (
    <details className="my-3 border-t">
      <summary className="cursor-pointer py-3 font-semibold">
        Commissioning checks · {passed}/{checks.length} passed
      </summary>
      <p className="text-sm">
        Record observed results with test accounts. Changing the plan resets
        this list. Export before leaving. This report cannot enable services or
        certify access.
      </p>
      {rows.map(({ test, procedure, result }) => (
        <label
          key={test}
          className="grid gap-2 border-b py-3 text-sm sm:grid-cols-[1fr_8rem] sm:items-center"
        >
          <span>
            <strong className="block">{test}</strong>
            {procedure}
          </span>
          <select
            aria-label={test + ' result'}
            className="min-h-11 rounded-lg border bg-background px-2"
            value={result}
            onChange={(e) =>
              set({ ...results, [test]: e.target.value as Outcome })
            }
          >
            {['Pending', 'Passed', 'Failed'].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
      ))}
      <p role="status" className="py-3">
        {failed} failed · {rows.length - passed - failed} pending ·{' '}
        {passed === rows.length
          ? 'Ready for owner review'
          : 'Keep commissioning open'}
      </p>
      <Button asChild variant="outline">
        <a
          download="campus-observations.json"
          href={
            'data:application/json;charset=utf-8,' +
            encodeURIComponent(
              JSON.stringify(
                { ...report, exportedAt: new Date().toISOString() },
                null,
                2,
              ),
            )
          }
        >
          Export observations
        </a>
      </Button>
      <Button type="button" variant="ghost" onClick={() => set({})}>
        Clear results
      </Button>
    </details>
  );
}
