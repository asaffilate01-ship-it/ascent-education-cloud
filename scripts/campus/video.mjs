// Terminate HTTPS at the site gateway. Keep the recorder and the RTSP relay private.
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { database } from './bridge.mjs';
const uuid = (s) =>
  typeof s === 'string' &&
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);
export function validRequest(x, tenant) {
  return (
    x?.tenantId === tenant &&
    uuid(tenant) &&
    uuid(x.viewerId) &&
    uuid(x.eventId) &&
    ['superadmin', 'security_officer'].includes(x.role) &&
    x.mode === 'live' &&
    typeof x.cameraId === 'string' &&
    /^dvr1_ch(0[1-9]|1[0-6])$/.test(x.cameraId)
  );
}
export function relay(channel) {
  return spawn(
    'ffmpeg',
    [
      '-nostdin',
      '-v',
      'error',
      '-rtsp_transport',
      'tcp',
      '-timeout',
      '7000000',
      '-i',
      'rtsp://127.0.0.1:8554/' + channel,
      '-map',
      '0:v:0',
      '-an',
      '-c:v',
      'copy',
      '-movflags',
      'frag_keyframe+empty_moov+default_base_moof',
      '-f',
      'mp4',
      'pipe:1',
    ],
    { stdio: ['ignore', 'pipe', 'ignore'] },
  );
}
export function gateway(env, permitted, start = relay) {
  const origin = new URL(env.MEDIA_ORIGIN);
  if (
    origin.protocol !== 'https:' ||
    origin.origin !== env.MEDIA_ORIGIN ||
    !uuid(env.CAMPUS_ID) ||
    !env.CCTV_GATEWAY_TOKEN ||
    env.CCTV_GATEWAY_TOKEN.length < 32
  )
    throw Error('Check gateway settings');
  const expected = Buffer.from('Bearer ' + env.CCTV_GATEWAY_TOKEN);
  const sessions = new Map();
  let playing = 0;
  return createServer(
    { requestTimeout: 10000, headersTimeout: 8000 },
    async (req, res) => {
      res.setHeader('Cache-Control', 'private, no-store');
      res.setHeader('Referrer-Policy', 'no-referrer');
      const reject = (code = 403) => {
        if (!res.headersSent) res.writeHead(code);
        res.end();
      };
      try {
        if (req.method === 'POST' && req.url === '/issue') {
          const token = Buffer.from(req.headers.authorization || '');
          if (
            token.length !== expected.length ||
            !timingSafeEqual(token, expected)
          )
            return reject();
          let raw = '';
          for await (const chunk of req) {
            raw += chunk;
            if (raw.length > 4096) return reject(413);
          }
          const item = JSON.parse(raw);
          if (!validRequest(item, env.CAMPUS_ID)) return reject();
          if (sessions.size >= 64) return reject(429);
          const key = randomBytes(32).toString('hex'),
            expires = Date.now() + 300000;
          sessions.set(key, { item, expires });
          setTimeout(() => sessions.delete(key), 30000).unref();
          res.writeHead(200, { 'Content-Type': 'application/json' });
          return res.end(
            JSON.stringify({
              url: origin.origin + '/live/' + key,
              mimeType: 'video/mp4',
              expiresAt: new Date(expires).toISOString(),
            }),
          );
        }
        if (req.method !== 'GET' || !/^\/live\/[0-9a-f]{64}$/.test(req.url))
          return reject();
        const key = req.url.slice(6),
          stored = sessions.get(key);
        sessions.delete(key);
        if (!stored || playing >= 16) return reject();
        const { item, expires } = stored;
        const check = () =>
          Promise.race([
            permitted(item),
            new Promise((resolve) =>
              setTimeout(() => resolve(false), 4000).unref(),
            ),
          ]);
        if (
          !(await check()) ||
          res.destroyed ||
          playing >= 16 ||
          expires <= Date.now()
        )
          return reject();
        const proc = start(item.cameraId);
        playing++;
        const stop = () => {
          proc.kill('SIGKILL');
          res.end();
        };
        const timer = setTimeout(stop, expires - Date.now());
        const poll = setInterval(async () => {
          try {
            if (!(await check())) stop();
          } catch {
            stop();
          }
        }, 10000);
        res.once('close', () => {
          playing--;
          clearTimeout(timer);
          clearInterval(poll);
          proc.kill('SIGKILL');
        });
        proc.once('error', () => reject(502));
        proc.once('exit', () => res.end());
        res.setHeader('Content-Type', 'video/mp4');
        proc.stdout.pipe(res);
      } catch {
        reject(503);
      }
    },
  );
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const sql = database(process.env);
  gateway(process.env, async (x) => {
    const [r] =
      await sql`select campus_access.may_stream(${x.eventId},${x.viewerId},${x.cameraId},${x.role}) as ok`;
    return r.ok === true;
  }).listen(9077, '127.0.0.1');
}
