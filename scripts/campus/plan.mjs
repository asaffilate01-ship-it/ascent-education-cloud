import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
const choices = JSON.parse(
  readFileSync(new URL('./choices.json', import.meta.url)),
);
export function resolvePlan(plan, host) {
  if (
    !['centre', 'cloud'].includes(host) ||
    plan?.version !== 1 ||
    Object.keys(plan).length !== 2 ||
    !plan.options ||
    Object.keys(plan.options).length !== Object.keys(choices).length ||
    Object.keys(choices).some((k) => ![0, 1].includes(plan.options[k]))
  )
    throw Error('Invalid installation plan');
  const o = plan.options;
  const assigned = (k) => o[k] === Number(host === 'cloud');
  const services = ['monitor', 'radius', 'video'].filter(assigned);
  const vpn = ['monitor', 'radius', 'video', 'omada'].some((k) => o[k] === 1);
  const manual = [];
  if (assigned('radius')) manual.push('FreeRADIUS 3 and protected NAS clients');
  if (assigned('video'))
    manual.push('FFmpeg, private MediaMTX and HTTPS reverse proxy');
  if (assigned('omada'))
    manual.push(
      'Omada Software Controller with private adoption and read-only API',
    );
  return {
    host,
    services,
    vpn,
    manual,
    tutorPCs: o.desk ? 3 : 1,
    station: Object.keys(choices)
      .slice(4)
      .map((k) => choices[k][1 + o[k]]),
  };
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  try {
    const [, , file, host, format] = process.argv;
    const result = resolvePlan(JSON.parse(readFileSync(file, 'utf8')), host);
    if (format === '--units') console.log(result.services.join(' '));
    else console.log(JSON.stringify(result, null, 2));
  } catch {
    console.error(
      'Expected a valid campus-plan.json and centre or cloud target.',
    );
    process.exitCode = 1;
  }
}
