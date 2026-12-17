// Technician command only. Inspect selected configuration and database grants without starting services.
import { readFileSync, lstatSync } from 'node:fs';
import { parseEnv } from 'node:util';
import { pathToFileURL } from 'node:url';
import { database } from './bridge.mjs';

const roles = {
  monitor: 'jhelum_monitor',
  video: 'jhelum_media',
  radius: 'jhelum_radius',
};
function check(value) {
  if (!value) throw Error('Configuration or grant check failed');
}
function origin(value) {
  const u = new URL(value);
  check(u.protocol === 'https:' && u.origin === value);
}
export function validate(service, env) {
  check(Object.hasOwn(roles, service));
  const db = new URL(env.CAMPUS_DATABASE_URL);
  check(
    ['postgresql:', 'postgres:'].includes(db.protocol) &&
      db.username === roles[service] &&
      db.password &&
      db.hostname &&
      !db.search &&
      !db.hash &&
      db.pathname.length > 1,
  );
  if (service === 'radius') check(env.STATION_KEY?.trim().length >= 32);
  if (service === 'video') {
    origin(env.MEDIA_ORIGIN);
    check(
      env.CCTV_GATEWAY_TOKEN?.trim().length >= 32 &&
        /^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(env.CAMPUS_ID),
    );
  }
  if (service === 'monitor') {
    origin(env.OPN_ORIGIN);
    origin(env.OMADA_ORIGIN);
    check(
      [
        'OPN_KEY',
        'OPN_SECRET',
        'PTCL_GATEWAY',
        'STORM_GATEWAY',
        'OMADA_CLIENT',
        'OMADA_SECRET',
      ].every((k) => env[k]?.trim()),
    );
    check(
      env.PTCL_GATEWAY !== env.STORM_GATEWAY &&
        ['OMADA_SITE', 'OMADA_ID'].every(
          (k) => env[k] && /^[a-zA-Z0-9_-]{1,100}$/.test(env[k]),
        ),
    );
    const entries = Object.entries(JSON.parse(env.OMADA_MACS));
    const seen = new Set();
    for (const [name, address] of entries) {
      check(
        /^(switch|lab-switch|ap-[1-8])$/.test(name) &&
          typeof address === 'string',
      );
      const mac = address.toLowerCase().replace(/[:-]/g, '');
      check(/^[0-9a-f]{12}$/.test(mac) && !seen.has(mac));
      seen.add(mac);
    }
    check(seen.size > 0);
  }
  return roles[service];
}

export async function inspect(service, env, connect = database) {
  const role = validate(service, env);
  const sql = connect(env);
  try {
    const [row] =
      await sql`select session_user=current_user and current_user=${role}::name
 and not (rolsuper or rolcreaterole or rolcreatedb or rolreplication or rolbypassrls)
 and not exists(select from pg_auth_members m where r.oid in(m.member,m.roleid))
 and has_schema_privilege(current_user,'campus_access','usage')
 and not exists(select from pg_class where relnamespace='campus_access'::regnamespace
 and relkind in ('r','p') and has_table_privilege(current_user,oid,'select,insert,update,delete,truncate')) as isolated,
 has_function_privilege(current_user,'campus_access.report(text,text)','execute') as monitor,
 has_function_privilege(current_user,'campus_access.admit(text,text,text)','execute') as admit,
 has_function_privilege(current_user,'campus_access.stop_lease(uuid,text)','execute') as stop,
 has_function_privilege(current_user,'campus_access.may_stream(uuid,uuid,text,text)','execute') as video
 from pg_roles r where rolname=current_user`;
    check(
      row?.isolated === true &&
        row.monitor === (service === 'monitor') &&
        row.video === (service === 'video') &&
        row.admit === (service === 'radius') &&
        row.stop === (service === 'radius'),
    );
  } finally {
    await sql.end({ timeout: 1 });
  }
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  try {
    const service = process.argv[2];
    check(process.argv.length === 3 && Object.hasOwn(roles, service));
    const file = '/etc/unipathway/' + service + '.env';
    const info = lstatSync(file);
    check(
      info.isFile() &&
        info.uid === 0 &&
        (info.mode & (service === 'radius' ? 0o037 : 0o077)) === 0,
    );
    await inspect(service, parseEnv(readFileSync(file, 'utf8')));
    console.log(
      'Configuration and selected database privileges verified. Test real devices separately.',
    );
  } catch {
    console.error(
      'Check service name, protected environment file, TLS, network and isolated database grants. No service started.',
    );
    process.exitCode = 1;
  }
}
