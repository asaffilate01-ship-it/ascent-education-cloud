// One private worker with one durable disk. Default mode only checks folders.
import { spawn } from 'node:child_process';
import { setTimeout as pause } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';

export function workerStep(mode) {
  if (mode === 'check') return ['scripts/check-domain-mail.mjs'];
  if (mode === 'initialise') return ['scripts/domain-mail-worker.mjs', '--initialise'];
  if (mode === 'run') return ['scripts/domain-mail-worker.mjs'];
  throw Error('Unknown mail worker mode');
}

async function start() {
  const mode = process.env.UNIPATHWAY_MAIL_MODE ?? 'check';
  const args = workerStep(mode);
  const env = { ...process.env };
  delete env.SUPABASE_SERVICE_ROLE_KEY;
  if (mode === 'check') delete env.UNIPATHWAY_ARCHIVE_SECRET;
  else {
    if (!env.UNIPATHWAY_ARCHIVE_SECRET || !env.STATE_DIRECTORY)
      throw Error('Missing private worker settings');
    env.UNIPATHWAY_ARCHIVE_ENABLED = 'true';
  }
  const stop = new AbortController();
  let child;
  const shutdown = () => { stop.abort(); child?.kill('SIGTERM'); };
  process.once('SIGINT', shutdown);
  process.once('SIGTERM', shutdown);
  do {
    const success = await new Promise(resolve => {
      child = spawn(process.execPath, args, { env, stdio: ['ignore', 'inherit', 'inherit'] });
      child.once('error', () => resolve(false));
      child.once('close', code => resolve(code === 0));
    });
    child = undefined;
    if (stop.signal.aborted) return;
    if (success) console.log('Archive worker completed', mode);
    else console.error('Archive worker needs review', mode);
    if (mode !== 'run') {
      console.log('Paused until the operator updates settings and redeploys.');
      while (!stop.signal.aborted) {
        await pause(3600000, undefined, {signal:stop.signal}).catch(() => {});
      }
      return;
    }
    await pause(300000, undefined, {signal:stop.signal}).catch(() => {});
  } while (!stop.signal.aborted);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  await start();
