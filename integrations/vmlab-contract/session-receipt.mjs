// Server-only, provider-neutral session status receipt. Never import in a browser.
// This is not an entitlement grant, launch ticket, usage invoice or grade.
const FIELDS = ['schema','issuer','audience','keyId','eventId','tenantRef','subjectRef','assignmentRef','attemptRef','sequence','state','issuedAt','expiresAt'];
const AUDIENCES = ['unipathway','skillfinch','traindirekt'];
const UUID = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
const KEY = /^[A-Za-z0-9_-]{1,64}$/;
const STATES = Object.freeze({
  reserved: ['provisioning','stop_requested','failed'],
  provisioning: ['ready','stop_requested','failed'],
  ready: ['connected','stop_requested','failed'],
  connected: ['stop_requested','failed'],
  failed: ['stop_requested','terminated'],
  stop_requested: ['terminated','failed'],
  terminated: [],
});
const enc = new TextEncoder();
const dec = new TextDecoder('utf-8', { fatal: true });
const exact = (v, keys) => v !== null && typeof v === 'object' && !Array.isArray(v) && Object.keys(v).length === keys.length && keys.every(k => Object.hasOwn(v,k));
const timestamp = v => Number.isSafeInteger(v) && v >= 0;
const encode = bytes => btoa(String.fromCharCode(...bytes)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
function decode(value, max) {
  if (typeof value !== 'string' || !value || value.length > Math.ceil(max*4/3) || !/^[A-Za-z0-9_-]+$/.test(value)) throw Error('invalid encoding');
  const bytes = Uint8Array.from(atob(value.replace(/-/g,'+').replace(/_/g,'/')+'='.repeat((4-value.length%4)%4)), c => c.charCodeAt(0));
  if (bytes.length > max || encode(bytes) !== value) throw Error('invalid encoding');
  return bytes;
}
function valid(c) {
  return exact(c,FIELDS) && c.schema === 'vmlab-session-receipt-v1' && c.issuer === 'vmlab' && AUDIENCES.includes(c.audience) && typeof c.keyId === 'string' && KEY.test(c.keyId) &&
    ['eventId','tenantRef','subjectRef','assignmentRef','attemptRef'].every(k => typeof c[k] === 'string' && UUID.test(c[k])) &&
    Number.isSafeInteger(c.sequence) && c.sequence > 0 && typeof c.state === 'string' && Object.hasOwn(STATES,c.state) && timestamp(c.issuedAt) && timestamp(c.expiresAt) && c.expiresAt > c.issuedAt && c.expiresAt-c.issuedAt <= 300;
}
export function sessionReceiptPayload(claims) {
  if (!valid(claims)) throw Error('invalid receipt claims');
  return encode(enc.encode(JSON.stringify(Object.fromEntries(FIELDS.map(k => [k,claims[k]])))));
}
export function sessionReceiptSigningBytes(payload) {
  return enc.encode('vmlab-session-receipt-v1.' + payload);
}
/** policy MUST be resolved server-side from an approved integration and attempt binding.
 * commitOnce MUST transactionally recheck the binding, key, revocation, previous state,
 * contiguous sequence and unique issuer/audience/eventId before updating the projection.
 * A failed session is not evidence of provider teardown. Only the independent broker
 * reconciliation may establish termination and accounting. This is not a live transport.
 */
export async function acceptSessionReceipt(envelope, policy, now, commitOnce) {
  try {
    if (policy?.enabled !== true || !timestamp(now) || typeof commitOnce !== 'function' || !exact(envelope,['payload','signature'])) return { status:'rejected' };
    const c = JSON.parse(dec.decode(decode(envelope.payload,2048)));
    if (!valid(c) || sessionReceiptPayload(c) !== envelope.payload || c.issuedAt > now+30 || c.issuedAt < now-300 || c.expiresAt <= now) return { status:'rejected' };
    for (const k of ['issuer','audience','keyId','tenantRef','subjectRef','assignmentRef','attemptRef']) if (c[k] !== policy[k]) return { status:'rejected' };
    if (!Number.isSafeInteger(policy.previousSequence) || policy.previousSequence < 0 || c.sequence !== policy.previousSequence+1) return { status:'rejected' };
    if (policy.previousSequence === 0 ? (policy.previousState !== null || c.state !== 'reserved') : (!Object.hasOwn(STATES,policy.previousState) || !STATES[policy.previousState].includes(c.state))) return { status:'rejected' };
    const key = policy.publicKey;
    if (!key || key.type !== 'public' || key.algorithm?.name !== 'Ed25519' || !key.usages.includes('verify')) return { status:'rejected' };
    const signature = decode(envelope.signature,64);
    if (signature.length !== 64 || !await crypto.subtle.verify('Ed25519',key,signature,sessionReceiptSigningBytes(envelope.payload))) return { status:'rejected' };
    if (await commitOnce(Object.freeze({...c})) !== true) return { status:'rejected' };
    return { status:'accepted-status-only', state:c.state, sequence:c.sequence, launchAuthority:false, gradeAuthority:false, billingAuthority:false };
  } catch { return { status:'rejected' }; }
}
