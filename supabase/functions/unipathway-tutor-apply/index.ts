import {archiveActive,archiveEmail} from '../_shared/archive-email.ts';
import { notifyTutorTeam } from '../_shared/tutor-mail.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import {
  corsHeaders,
  getClientIp,
  rateLimit,
  rateLimitResponse,
} from '../_shared/cors.ts';
import { acceptedTurnstileOutcome } from '../_shared/unipathway-turnstile.ts';
import { readTutor } from '../_shared/tutor-form.ts';
const json = (body: Record<string, unknown>, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      'content-type': 'application/json',
      'cache-control': 'no-store',
    },
  });
async function validateChallenge(token: string): Promise<boolean | null> {
  const secret = Deno.env.get('TURNSTILE_SECRET_KEY');
  const hosts = (Deno.env.get('TURNSTILE_ALLOWED_HOSTNAMES') || '')
    .split(',')
    .map((x) => x.trim().toLowerCase())
    .filter(Boolean);
  if (!secret || !hosts.length) return null;
  const form = new FormData();
  form.set('secret', secret);
  form.set('response', token);
  try {
    const result = await fetch(
      'https://challenges.cloudflare.com/turnstile/v0/siteverify',
      {
        method: 'POST',
        body: form,
        signal: AbortSignal.timeout(7000),
      },
    );
    return (
      result.ok &&
      acceptedTurnstileOutcome(await result.json(), hosts, 'unipathway-enquiry')
    );
  } catch {
    return false;
  }
}
async function contactDigest(email: string): Promise<string | null> {
  const pepper = Deno.env.get('ENQUIRY_QUOTA_PEPPER');
  if (!pepper || pepper.length < 32) return null;
  const bytes = new TextEncoder().encode(pepper + ':' + email);
  const hash = await crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(hash)]
    .map((n) => n.toString(16).padStart(2, '0'))
    .join('');
}
Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS')
    return new Response(null, { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  if (Deno.env.get('UNIPATHWAY_TUTOR_INTAKE_ENABLED') !== 'true')
    return json({ error: 'Registration closed' }, 503);
  if (
    !/^application\/json(?:\s*;|$)/i.test(req.headers.get('content-type') || '')
  )
    return json({ error: 'JSON only' }, 415);
  if (!rateLimit(getClientIp(req), 4, 60000)) return rateLimitResponse();
  const invalid = () => json({ error: 'Check the application.' }, 400);
  const unavailable = () => json({ error: 'Receipt unavailable.' }, 503);
  const reader = req.body?.getReader();
  if (!reader) return invalid();
  let input;
  try {
    const decoder = new TextDecoder('utf-8', { fatal: true });
    let size = 0,
      body = '';
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > 160000) {
        await reader.cancel();
        return json({ error: 'Too large' }, 413);
      }
      body += decoder.decode(value, { stream: true });
    }
    input = JSON.parse(body + decoder.decode());
  } catch {
    return invalid();
  }
  const url = Deno.env.get('SUPABASE_URL'),
    key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !key) return unavailable();
  const admin = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const notify = (
    id: string,
    applicant?: { email: string; reference: string },
  ) =>
    notifyTutorTeam(
      id,
      Deno.env.get('RESEND_API_KEY'),
      async (lease, accepted) => {
        const result = await admin.rpc('tutor_mail_attempt', {
          p_id: id,
          p_lease: lease,
          p_accepted: accepted,
        });
        if (result.error) throw Error();
        return result.data;
      },
      fetch,
      applicant,
      !archiveActive(url,Deno.env.get('UNIPATHWAY_ARCHIVE_ENABLED'))?undefined:(id,mail)=>archiveEmail(async event=>{
     const result=await admin.rpc('capture_uni_email',{p_event:event}).abortSignal(AbortSignal.timeout(3000));
     return !result.error&&!!result.data;
    },id,mail),
    );
  if (
    typeof input?.retry_mail === 'string' &&
    Object.keys(input).length === 1
  ) {
    const auth = req.headers.get('Authorization');
    const anon = Deno.env.get('SUPABASE_ANON_KEY');
    if (
      !anon ||
      !auth?.startsWith('Bearer ') ||
      !/^[a-f0-9-]{36}$/.test(input.retry_mail)
    )
      return invalid();
    try {
      const reviewer = createClient(url, anon, {
        global: { headers: { Authorization: auth } },
        auth: { persistSession: false, autoRefreshToken: false },
      });
      const result = await reviewer.rpc('review_tutor_intake', {
        p_id: input.retry_mail,
      });
      if (result.error || result.data?.id !== input.retry_mail)
        return json({ error: 'Forbidden' }, 403);
      return json({ accepted: await notify(input.retry_mail) });
    } catch {
      return unavailable();
    }
  }
  const a = readTutor(input?.application),
    id = input?.request_id,
    token = input?.captcha_token;
  if (
    !a ||
    Object.keys(input).sort().join(',') !==
      'application,captcha_token,request_id' ||
    typeof id !== 'string' ||
    !/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(
      id,
    ) ||
    typeof token !== 'string' ||
    token.length < 20 ||
    token.length > 2500
  )
    return invalid();
  try {
    const challenge = await validateChallenge(token);
    if (challenge === null) return unavailable();
    if (!challenge) return json({ error: 'Verification expired.' }, 403);
    const digest = await contactDigest(String(a.email).toLowerCase());
    if (!digest) return unavailable();
    const { data, error } = await admin.rpc('save_tutor_intake', {
      p_id: id,
      p_digest: digest,
      p_form: a,
    });
    if (error || typeof data !== 'string' || !/^UP-[A-F0-9]{12}$/.test(data))
      return unavailable();
    await notify(id, { email: String(a.email), reference: data });
    return json({ kind: 'tutor-v1', request_id: id, reference: data });
  } catch {
    return unavailable();
  }
});
