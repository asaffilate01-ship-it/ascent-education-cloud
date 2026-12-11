export const evidenceKinds=['operator_identity','company_registration','funding_evidence','landlord_consent','head_lease','sublease','franchise_agreement','academic_approval'] as const;
export type EvidenceKind=typeof evidenceKinds[number];
export const evidenceKindLabels:Record<EvidenceKind,string>={operator_identity:'Operator identity',company_registration:'Company registration',funding_evidence:'Funding evidence',landlord_consent:'Landlord consent',head_lease:'Head lease',sublease:'Sublease',franchise_agreement:'Franchise agreement',academic_approval:'Academic approval'};
export const VAULT_BUCKET='uni-franchise-evidence';
export const MAX_VAULT_BYTES=10*1024*1024;
export type ReservationInput={tenant_id:string;plan_id:string;request_key:string;kind:EvidenceKind;evidence_ref:string;declared_bytes:number;declared_sha256:string};
export type Reservation=ReservationInput&{id:string;object_path:string;created_by:string;created_at:string};
type Scoped={tenant_id:string;plan_id:string;document_id:string};
export type Submission=Scoped&{id:string;created_by:string;created_at:string};
export type Scan=Scoped&{id:string;submission_id:string;object_version:string;content_sha256:string;result:'clean'|'quarantined';scan_ref:string;scanned_at:string};
export type ReviewInput=Scoped&{decision:'accepted_for_planning'|'changes_requested';review_ref:string};
export type Review=ReviewInput&{id:string;reviewed_by:string;reviewed_at:string};
export type WithdrawalInput=Scoped&{evidence_ref:string};
export type Withdrawal=WithdrawalInput&{id:string;created_by:string;created_at:string};
export type VaultRecord={document:Reservation;submission?:Submission;scan?:Scan;review?:Review;withdrawal?:Withdrawal};
const uuid=(v:unknown):v is string=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(v);
const stamp=(v:unknown):v is string=>typeof v==='string'&&/(Z|[+-]\d\d:\d\d)$/.test(v)&&Number.isFinite(Date.parse(v));
export const vaultRef=(v:unknown):v is string=>typeof v==='string'&&/^[A-Za-z0-9._:-]{1,100}$/.test(v);
const sha256=(v:unknown):v is string=>typeof v==='string'&&/^[0-9a-f]{64}$/.test(v);
const bytes=(v:unknown):v is number=>typeof v==='number'&&Number.isInteger(v)&&v>=5&&v<=MAX_VAULT_BYTES;
const exact=(v:unknown,keys:string[]):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
export function vaultPath(tenant:string,plan:string,document:string){
 if(!uuid(tenant)||!uuid(plan)||!uuid(document))throw Error('Invalid evidence scope');
 return tenant+'/'+plan+'/'+document+'.pdf';
}
export function validReservation(v:unknown,tenant:string,plan:string):v is Reservation{
 return uuid(tenant)&&uuid(plan)&&exact(v,['id','tenant_id','plan_id','request_key','kind','evidence_ref','declared_bytes','declared_sha256','object_path','created_by','created_at'])
 &&uuid(v.id)&&v.tenant_id===tenant&&v.plan_id===plan&&uuid(v.request_key)&&uuid(v.created_by)&&stamp(v.created_at)
 &&evidenceKinds.includes(v.kind as EvidenceKind)&&vaultRef(v.evidence_ref)&&bytes(v.declared_bytes)&&sha256(v.declared_sha256)&&v.object_path===vaultPath(tenant,plan,v.id);
}
export function matchesReservation(r:Reservation,p:ReservationInput,actor:string){
 return r.created_by===actor&&r.tenant_id===p.tenant_id&&r.plan_id===p.plan_id&&r.request_key===p.request_key&&r.kind===p.kind&&r.evidence_ref===p.evidence_ref&&r.declared_bytes===p.declared_bytes&&r.declared_sha256===p.declared_sha256;
}
export async function verifyPdf(file:Blob,expectedBytes?:number){
 if(file.type!=='application/pdf'||!bytes(file.size)||(expectedBytes!==undefined&&file.size!==expectedBytes))throw Error('Choose a PDF of the reserved size, no more than 10 MB.');
 const signature=new Uint8Array(await file.slice(0,5).arrayBuffer());
 if(signature.length!==5||signature.some((v,i)=>v!==[37,80,68,70,45][i]))throw Error('File does not begin with a PDF signature.');
 // This lightweight check is not malware detection. The trusted scanner
 // attestation for the stored immutable version is still mandatory.
}
/** Exact file binding, not an antivirus verdict. Never transmit a file to an AI. */
export async function pdfFingerprint(file:Blob,expectedBytes?:number,expectedDigest?:string){
 await verifyPdf(file,expectedBytes);
 if(!globalThis.crypto?.subtle)throw Error('Secure file fingerprint unavailable.');
 const buffer=await globalThis.crypto.subtle.digest('SHA-256',await file.arrayBuffer());
 const digest=Array.from(new Uint8Array(buffer),byte=>byte.toString(16).padStart(2,'0')).join('');
 if(expectedDigest!==undefined&&(!sha256(expectedDigest)||digest!==expectedDigest))throw Error('PDF content differs from the reservation.');
 return digest;
}
const base=['id','tenant_id','plan_id','document_id'];
export function parseVault(documents:unknown,submissions:unknown,scans:unknown,reviews:unknown,withdrawals:unknown,tenant:string,actor:string,hq:boolean){
 if(!uuid(tenant)||!uuid(actor))throw Error('Unverified actor or tenant');
 const rows=(v:unknown)=>{if(!Array.isArray(v)||v.length>10000||v.some(r=>!r||typeof r!=='object'||Array.isArray(r)))throw Error('Unverified vault records');return v as Record<string,unknown>[]};
 const ids=new Set<string>(),requestKeys=new Set<string>(),map=new Map<string,VaultRecord>();
 for(const d of rows(documents)){
  if(!uuid(d.plan_id)||!validReservation(d,tenant,d.plan_id)||(!hq&&d.created_by!==actor)||ids.has(d.id)||requestKeys.has(d.request_key))throw Error('Unverified document');
  ids.add(d.id);requestKeys.add(d.request_key);map.set(d.id,{document:d});
 }
 function record(r:Record<string,unknown>){
  if(!uuid(r.id)||ids.has(r.id)||!uuid(r.document_id)||r.tenant_id!==tenant)throw Error('Unverified record identity');
  const c=map.get(r.document_id);if(!c||c.document.plan_id!==r.plan_id)throw Error('Unverified record scope');
  ids.add(r.id);return c;
 }
 for(const r of rows(submissions)){
  if(!exact(r,[...base,'created_by','created_at'])||!uuid(r.created_by)||!stamp(r.created_at))throw Error('Unverified submission');
  const c=record(r);if(c.submission||r.created_by!==c.document.created_by||Date.parse(r.created_at)<Date.parse(c.document.created_at))throw Error('Invalid submission');
  c.submission=r as unknown as Submission;
 }
 for(const r of rows(scans)){
  if(!exact(r,[...base,'submission_id','object_version','content_sha256','result','scan_ref','scanned_at'])||!stamp(r.scanned_at)||!vaultRef(r.scan_ref)||!sha256(r.content_sha256)||typeof r.object_version!=='string'||r.object_version.length<1||r.object_version.length>200||(r.result!=='clean'&&r.result!=='quarantined'))throw Error('Unverified scan');
  const c=record(r);if(c.scan||!c.submission||r.submission_id!==c.submission.id||Date.parse(r.scanned_at)<Date.parse(c.submission.created_at)||(r.result==='clean'&&r.content_sha256!==c.document.declared_sha256))throw Error('Invalid scan link');
  c.scan=r as unknown as Scan;
 }
 for(const r of rows(reviews)){
  if(!exact(r,[...base,'decision','review_ref','reviewed_by','reviewed_at'])||!uuid(r.reviewed_by)||!stamp(r.reviewed_at)||!vaultRef(r.review_ref)||(r.decision!=='accepted_for_planning'&&r.decision!=='changes_requested'))throw Error('Unverified review');
  const c=record(r);if(c.review||c.scan?.result!=='clean'||r.reviewed_by===c.document.created_by||Date.parse(r.reviewed_at)<Date.parse(c.scan.scanned_at))throw Error('Independent clean-file review required');
  c.review=r as unknown as Review;
 }
 for(const r of rows(withdrawals)){
  if(!exact(r,[...base,'evidence_ref','created_by','created_at'])||!uuid(r.created_by)||!stamp(r.created_at)||!vaultRef(r.evidence_ref))throw Error('Unverified withdrawal');
  const c=record(r);if(c.withdrawal||Date.parse(r.created_at)<Date.parse(c.document.created_at))throw Error('Invalid withdrawal');
  c.withdrawal=r as unknown as Withdrawal;
 }
 return [...map.values()].sort((a,b)=>b.document.created_at.localeCompare(a.document.created_at)||a.document.id.localeCompare(b.document.id));
}
export function vaultStage(r:VaultRecord,now=new Date()){
 if(r.withdrawal)return 'withdrawn';
 if(!r.submission)return Date.parse(r.document.created_at)<=now.getTime()-86400000?'expired':'reserved';
 if(!r.scan)return 'awaiting_security_review';
 if(r.scan.result==='quarantined')return 'quarantined';
 return r.review?.decision||'awaiting_hq_review';
}
export function vaultEnabled(){
 return import.meta.env.VITE_UNIPATHWAY_FRANCHISE_DOCUMENTS_ENABLED==='true'
 &&import.meta.env.VITE_UNIPATHWAY_FRANCHISE_MANAGEMENT_ENABLED==='true'
 &&import.meta.env.VITE_UNIPATHWAY_INSTITUTIONAL_AUTH_ENABLED==='true';
}
