// Run on the campus server only. No HTTP listener for RADIUS or telemetry.
import { createHmac } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import postgres from 'postgres';

export function database(env) {
  const url = new URL(env.CAMPUS_DATABASE_URL);
  if (
    !['postgres:', 'postgresql:'].includes(url.protocol) ||
    url.search ||
    !url.username ||
    !url.password
  )
    throw Error('Dedicated direct database URL required');
  return postgres(url.href, {
    ssl: 'verify-full',
    max: 2,
    connect_timeout: 5,
    prepare: false,
    onnotice: () => {},
  });
}
function id(s) {
  if (typeof s !== 'string' || !/^[A-Za-z0-9_-]{1,100}$/.test(s))
    throw Error('Invalid identifier');
  return s;
}
export async function radius(sql, body, key) {
  if (
    !key ||
    key.length < 32 ||
    typeof body?.device !== 'string' ||
    !/^([0-9a-f]{2}[:-]?){5}[0-9a-f]{2}$/i.test(body.device)
  )
    throw Error('Missing station identity');
  const device = createHmac('sha256', key)
    .update(body.device.replace(/[:-]/g, '').toLowerCase())
    .digest('hex');
  if (body.action === 'stop') {
    const [row] =
      await sql`select campus_access.stop_lease(${body.ticket}::uuid,${device}) as stopped`;
    return { stopped: row.stopped === true };
  }
  const guest = body.action === 'guest';
  if (!guest && body.action !== 'certificate')
    throw Error('Unsupported source');
  // The local RADIUS hook supplies the verified certificate SAN, never the outer EAP username.
  const login = guest ? body.login : body.san;
  if (
    typeof login !== 'string' ||
    !/^[-a-z0-9._+]+@unipathway[.]pk$/i.test(login) ||
    (guest &&
      (!/^guest-[0-9a-f]{8}@unipathway[.]pk$/.test(login) ||
        !/^[a-f0-9]{16}$/.test(body.code)))
  )
    return { allow: false };
  const [row] =
    await sql`select campus_access.admit(${login},${device},${guest ? body.code : null}) as grant_data`;
  const p = row.grant_data;
  if (
    !p ||
    !(guest ? [50] : [20, 30, 40]).includes(p.vlan) ||
    !Number.isInteger(p.seconds) ||
    p.seconds < 1 ||
    p.seconds > (guest ? 5400 : 3600) ||
    !p.ticket
  )
    return { allow: false };
  return {
    allow: true,
    reply: {
      'Tunnel-Type': 'VLAN',
      'Tunnel-Medium-Type': 'IEEE-802',
      'Tunnel-Private-Group-Id': String(p.vlan),
      'Session-Timeout': p.seconds,
      Class: p.ticket,
    },
  };
}
async function read(origin, path, headers, body) {
  const url = new URL(origin);
  if (
    url.protocol !== 'https:' ||
    url.username ||
    url.password ||
    url.href !== url.origin + '/'
  )
    throw Error('HTTPS origin required');
  const r = await fetch(url.origin + path, {
    headers,
    redirect: 'error',
    signal: AbortSignal.timeout(6000),
    ...(body ? { method: 'POST', body: JSON.stringify(body) } : {}),
  });
  if (!r.ok) throw Error('Controller unavailable');
  return r.json();
}
export function wanState(data, name) {
  const rows = data?.items ?? data?.rows;
  if (!name || !Array.isArray(rows)) return 'unknown';
  const found = rows.filter((r) => r.name === name);
  if (found.length !== 1) return 'unknown';
  const state = String(
    found[0].status_translated || found[0].status,
  ).toLowerCase();
  return ['online', 'offline'].includes(state) ? state : 'unknown';
}
export async function collect(env, request = read) {
  const states = { stormfiber: 'unknown', ptcl: 'unknown' };
  try {
    const auth = Buffer.from(env.OPN_KEY + ':' + env.OPN_SECRET).toString(
      'base64',
    );
    const data = await request(env.OPN_ORIGIN, '/api/routes/gateway/status', {
      Authorization: 'Basic ' + auth,
    });
    if (env.PTCL_GATEWAY !== env.STORM_GATEWAY) {
      states.ptcl = wanState(data, env.PTCL_GATEWAY);
      states.stormfiber = wanState(data, env.STORM_GATEWAY);
    }
  } catch {
    /* No response is not evidence of a failed uplink. */
  }
  const assets = Object.entries(JSON.parse(env.OMADA_MACS || '{}')).filter(
    ([k]) => /^(switch|lab-switch|ap-[1-8])$/.test(k),
  );
  for (const [k] of assets) states[k] = 'unknown';
  if (!assets.length) return states;
  try {
    const controller = id(env.OMADA_ID),
      site = id(env.OMADA_SITE);
    const login = await request(
      env.OMADA_ORIGIN,
      '/openapi/authorize/token?grant_type=client_credentials',
      { 'Content-Type': 'application/json' },
      {
        omadacId: controller,
        client_id: env.OMADA_CLIENT,
        client_secret: env.OMADA_SECRET,
      },
    );
    if (login.errorCode !== 0 || !login.result?.accessToken) return states;
    const devices = await request(
      env.OMADA_ORIGIN,
      '/openapi/v1/' +
        controller +
        '/sites/' +
        site +
        '/devices?page=1&pageSize=100',
      { Authorization: 'AccessToken=' + login.result.accessToken },
    );
    if (devices.errorCode !== 0 || !Array.isArray(devices.result?.data))
      return states;
    const mac = (s) => String(s).replace(/[:-]/g, '').toLowerCase();
    for (const [k, v] of assets) {
      if (!/^[0-9a-f]{12}$/.test(mac(v))) continue;
      const matches = devices.result.data.filter((d) => mac(d.mac) === mac(v));
      if (matches.length !== 1) continue;
      const value = String(matches[0].status).toLowerCase();
      if (
        value === 'connected' ||
        (env.OMADA_CONNECTED && value === env.OMADA_CONNECTED)
      )
        states[k] = 'online';
      else if (
        value === 'disconnected' ||
        (env.OMADA_DISCONNECTED && value === env.OMADA_DISCONNECTED)
      )
        states[k] = 'offline';
    }
  } catch {
    /* Preserve unknown states. */
  }
  return states;
}
async function run() {
  const sql = database(process.env);
  try {
    if (process.argv[2] === 'monitor') {
      const states = await collect(process.env);
      for (const [key, value] of Object.entries(states))
        await sql`select campus_access.report(${key},${value})`;
      console.log(JSON.stringify(states));
    } else if (process.argv[2] === 'radius') {
      let input = '';
      for await (const chunk of process.stdin) {
        input += chunk;
        if (input.length > 4096) throw Error('Oversize');
      }
      console.log(
        JSON.stringify(
          await radius(sql, JSON.parse(input), process.env.STATION_KEY),
        ),
      );
    } else throw Error('Choose monitor or radius');
  } finally {
    await sql.end({ timeout: 2 });
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  run().catch(() => {
    console.error(
      'Campus bridge request failed. Deny access and check local configuration.',
    );
    process.exitCode = 1;
  });
