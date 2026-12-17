// FreeRADIUS 3 rlm_exec. Select the action in server config, never from the packet.
import { readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';
import { pathToFileURL } from 'node:url';
import { database, radius } from './bridge.mjs';

const ticket = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;

export async function hook(action, attrs, sql, key) {
  const device = attrs.CALLING_STATION_ID;
  let input;
  if (action === 'certificate') {
    // Tmp-String-0 must be overwritten from the verified peer certificate by post-auth.
    input = { action, device, san: attrs.TMP_STRING_0 };
  } else if (action === 'guest') {
    input = {
      action,
      device,
      login: attrs.USER_NAME,
      code: attrs.USER_PASSWORD,
    };
  } else if (action === 'stop') {
    if (!['Stop', '2'].includes(attrs.ACCT_STATUS_TYPE))
      throw Error('Expected stop');
    let value = attrs.CLASS;
    if (/^0x[0-9a-f]{72}$/i.test(value))
      value = Buffer.from(value.slice(2), 'hex').toString('utf8');
    if (!ticket.test(value)) throw Error('Invalid lease');
    input = { action, device, ticket: value };
  } else throw Error('Unsupported action');
  const result = await radius(sql, input, key);
  if (action === 'stop' && result.stopped) return '';
  if (!result.allow || !ticket.test(result.reply.Class)) throw Error('Denied');
  const reply = result.reply;
  return [
    'Tunnel-Type := VLAN',
    'Tunnel-Medium-Type := IEEE-802',
    'Tunnel-Private-Group-Id := "' + reply['Tunnel-Private-Group-Id'] + '"',
    'Session-Timeout := ' + reply['Session-Timeout'],
    'Class := 0x' + Buffer.from(reply.Class).toString('hex'),
  ].join(', ');
}

async function main() {
  const env = parseEnv(readFileSync('/etc/unipathway/radius.env', 'utf8'));
  const sql = database(env);
  try {
    const response = await hook(
      process.argv[2],
      process.env,
      sql,
      env.STATION_KEY,
    );
    if (response) console.log(response);
  } finally {
    await sql.end({ timeout: 1 });
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  main().catch(() => {
    process.exitCode = 1;
  });
