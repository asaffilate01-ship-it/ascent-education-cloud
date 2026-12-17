import CampusHandover from './CampusHandover';
import { useState } from 'react';
import choices from '../../../scripts/campus/choices.json';
import { Button } from '@/components/ui/button';

type Key = keyof typeof choices;
const keys = Object.keys(choices) as Key[];
const preset = (cloud: boolean) =>
  Object.fromEntries(
    keys.map((k) => [
      k,
      Number(cloud && ['monitor', 'radius', 'omada', 'video'].includes(k)),
    ]),
  ) as Record<Key, number>;

export default function CampusPlan() {
  const [options, set] = useState(() => preset(false));
  const servers = keys.slice(0, 4);
  const cloud = servers.filter((k) => options[k]);
  const link =
    'data:application/json;charset=utf-8,' +
    encodeURIComponent(JSON.stringify({ version: 1, options }, null, 2));
  return (
    <details className="border-y py-1">
      <summary className="cursor-pointer py-3 font-bold">
        Plan local or cloud installation
      </summary>
      <p className="text-sm text-muted-foreground">
        Download a technician plan. These choices stay in this tab and never
        activate a service. The dual-WAN firewall, touch inputs, OBS capture and
        Hikvision recorder stay on site.
      </p>
      <div className="my-3 flex flex-wrap gap-2">
        {[false, true].map((c) => (
          <Button
            type="button"
            key={String(c)}
            variant="outline"
            className="min-h-11"
            onClick={() =>
              set((old) => ({
                ...old,
                ...Object.fromEntries(servers.map((k) => [k, Number(c)])),
              }))
            }
          >
            {c ? 'Cloud servers' : 'Local servers'}
          </Button>
        ))}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {keys.map((k) => (
          <label key={k} className="min-w-0 text-sm font-medium">
            {choices[k][0]}
            <select
              className="mt-1 block min-h-11 w-full rounded-md border bg-background px-2"
              value={options[k]}
              onChange={(e) => set({ ...options, [k]: Number(e.target.value) })}
            >
              {choices[k].slice(1).map((name, i) => (
                <option value={i} key={name}>
                  {name}
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>
      <div role="status" className="my-4 space-y-2 text-sm">
        <strong>
          {options.desk ? 9 : 7} teaching PCs for nine displays · {cloud.length}{' '}
          of 4 server services in the cloud
        </strong>
        {cloud.length > 0 && (
          <p>
            Test the private VPN and both internet links before switching.{' '}
            {options.radius === 1
              ? 'New Wi-Fi logins depend on the tunnel and database.'
              : ''}
          </p>
        )}
        <p>
          Even local authentication needs the hosted permissions database. Web
          office and recording uploads need separately approved destinations.
        </p>
      </div>
      <Button asChild className="mb-3 min-h-11">
        <a href={link} download="campus-plan.json">
          Download installation plan
        </a>
      </Button>
      <CampusHandover key={JSON.stringify(options)} plan={options}/>
    </details>
  );
}
