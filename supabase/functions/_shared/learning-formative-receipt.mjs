// Server-only v1 formative receipt protocol. No issuer or HTTP handler is
// installed by this module. Never import into the browser or trust a local export.
const FIELDS=['schema','issuer','audience','keyId','eventId','tenantRef','subjectRef','assignmentRef','consentRef','reviewRef','evidenceDigest','issuedAt','expiresAt','purpose'];
const PARTNERS=['skillfinch','unipathway','zakstrader-academy','traindirekt','stemcoach'];
const UUID=/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
const HEX=/^[a-f0-9]{64}$/;
const KEY=/^[a-zA-Z0-9_-]{1,64}$/;
const enc=new TextEncoder();
const dec=new TextDecoder('utf-8',{fatal:true});
const exact=(x,fields)=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===fields.length&&fields.every(k=>Object.prototype.hasOwnProperty.call(x,k));
const identifier=x=>typeof x==='string'&&UUID.test(x);
const timestamp=x=>Number.isSafeInteger(x)&&x>=0;
const encode=bytes=>btoa(String.fromCharCode(...bytes)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
function decode(value,max){
 if(typeof value!=='string'||!value||value.length>Math.ceil(max*4/3)||!/^[A-Za-z0-9_-]+$/.test(value))throw Error('invalid encoding');
 const bytes=Uint8Array.from(atob(value.replace(/-/g,'+').replace(/_/g,'/')+'='.repeat((4-value.length%4)%4)),c=>c.charCodeAt(0));
 if(bytes.length>max||encode(bytes)!==value)throw Error('invalid encoding');
 return bytes;
}
function valid(c){
 return exact(c,FIELDS)&&c.schema==='learning-formative-receipt-v1'&&PARTNERS.includes(c.issuer)&&PARTNERS.includes(c.audience)&&c.issuer!==c.audience&&typeof c.keyId==='string'&&KEY.test(c.keyId)&&['eventId','tenantRef','subjectRef','assignmentRef','consentRef','reviewRef'].every(k=>identifier(c[k]))&&typeof c.evidenceDigest==='string'&&HEX.test(c.evidenceDigest)&&timestamp(c.issuedAt)&&timestamp(c.expiresAt)&&c.expiresAt>c.issuedAt&&c.expiresAt-c.issuedAt<=300&&c.purpose==='tutor-reviewed-formative';
}
// Only an authorised server may construct these bytes after verifying tutor
// review, explicit consent and assignment mapping; this does not issue a grade.
export function receiptPayload(claims){
 if(!valid(claims))throw Error('invalid receipt claims');
 return encode(enc.encode(JSON.stringify(Object.fromEntries(FIELDS.map(k=>[k,claims[k]])))));
}
export function receiptSigningBytes(payload){
 return enc.encode('learning-formative-receipt-v1.'+payload);
}
/** policy is resolved by the receiving server from approved mapping and pinned
 * issuer registry; never from the browser, envelope or untrusted headers.
 * acceptOnce must atomically recheck current consent, assignment, issuer key
 * revocation and insert a unique (issuer,audience,eventId) durable record.
 * Do not use an in-memory implementation in production. */
export async function acceptFormativeReceipt(envelope,policy,now,acceptOnce){
 try{
  if(policy?.enabled!==true||!timestamp(now)||typeof acceptOnce!=='function'||!exact(envelope,['payload','signature']))return {status:'rejected'};
  const c=JSON.parse(dec.decode(decode(envelope.payload,2048)));
  if(!valid(c)||receiptPayload(c)!==envelope.payload||c.issuedAt>now+30||c.expiresAt<=now||c.issuedAt<now-300)return {status:'rejected'};
  for(const k of ['issuer','audience','keyId','tenantRef','subjectRef','assignmentRef','consentRef'])if(c[k]!==policy[k])return {status:'rejected'};
  const key=policy.publicKey;
  if(!key||key.type!=='public'||key.algorithm?.name!=='Ed25519'||!key.usages.includes('verify'))return {status:'rejected'};
  const signature=decode(envelope.signature,64);
  if(signature.length!==64||!await crypto.subtle.verify('Ed25519',key,signature,receiptSigningBytes(envelope.payload)))return {status:'rejected'};
  if(await acceptOnce(Object.freeze({...c}))!==true)return {status:'rejected'};
  return {status:'accepted-formative-only',officialGrade:false,competencyAward:false,executionAuthority:false};
 }catch{return {status:'rejected'};}
}
