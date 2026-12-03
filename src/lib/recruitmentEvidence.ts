export const evidenceKinds=['qualification','reference','experience'] as const;
export type EvidenceKind=typeof evidenceKinds[number];
export type EvidenceState='recorded'|'confirmed'|'follow_up';
export type EvidenceAction='record'|'confirm'|'follow_up';
export const evidenceLabels:Record<EvidenceKind,string>={qualification:'Qualification / certificate',reference:'Professional reference',experience:'Teaching or professional experience'};
export type EvidenceCheck={kind:EvidenceKind;state:EvidenceState;evidence_ref:string;revision:number;recorded_by_me:boolean;updated_at:string};
export type EvidenceCandidate={id:string;tenant_id:string;candidate_name:string;created_at:string;enquiry_revision:number;checks:EvidenceCheck[]};
const uuid=(v:unknown)=>typeof v==='string'&&/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(v);
const date=(v:unknown)=>typeof v==='string'&&Number.isFinite(Date.parse(v));
const rev=(v:unknown)=>typeof v==='number'&&Number.isSafeInteger(v)&&v>0;
export const validEvidenceRef=(v:unknown)=>typeof v==='string'&&/^[A-Za-z0-9][A-Za-z0-9._/-]{5,99}$/.test(v);
export function readEvidenceQueue(raw:unknown,tenant:string,offset:number):EvidenceCandidate[]{
 const v=raw as {tenant_id?:unknown;offset?:unknown;rows?:EvidenceCandidate[]}|null;
 if(!v||v.tenant_id!==tenant||v.offset!==offset||!Array.isArray(v.rows)||v.rows.length>26||new Set(v.rows.map(r=>r?.id)).size!==v.rows.length||v.rows.some(r=>!r||!uuid(r.id)||r.tenant_id!==tenant||typeof r.candidate_name!=='string'||r.candidate_name.length<2||r.candidate_name.length>200||!date(r.created_at)||!rev(r.enquiry_revision)||!Array.isArray(r.checks)||r.checks.length>3||new Set(r.checks.map(c=>c?.kind)).size!==r.checks.length||r.checks.some(c=>!c||!evidenceKinds.includes(c.kind)||!['recorded','confirmed','follow_up'].includes(c.state)||!validEvidenceRef(c.evidence_ref)||!rev(c.revision)||typeof c.recorded_by_me!=='boolean'||!date(c.updated_at))))throw Error('Unverified recruitment evidence');
 return v.rows;
}
export function checkEvidenceReceipt(raw:unknown,id:string,kind:EvidenceKind,revision:number,action:EvidenceAction){
 const v=raw as {enquiry_id?:unknown;kind?:unknown;revision?:unknown;state?:unknown}|null;
 if(!v||v.enquiry_id!==id||v.kind!==kind||v.revision!==revision+1||v.state!==(action==='record'?'recorded':action==='confirm'?'confirmed':'follow_up'))throw Error('Unconfirmed evidence update');
}

export type EvidenceProgress={confirmed:number;missing:number;awaitingMe:number;awaitingColleague:number;followUp:number};
export type EvidenceFilter='all'|'actionable'|'waiting'|'reviewed';
export function evidenceProgress(candidate:EvidenceCandidate):EvidenceProgress{
 const result:EvidenceProgress={confirmed:0,missing:0,awaitingMe:0,awaitingColleague:0,followUp:0};
 for(const kind of evidenceKinds){
  const check=candidate.checks.find(c=>c.kind===kind);
  if(!check)result.missing++;
  else if(check.state==='confirmed')result.confirmed++;
  else if(check.state==='follow_up')result.followUp++;
  else if(check.recorded_by_me)result.awaitingColleague++;
  else result.awaitingMe++;
 }
 return result;
}
export function matchesEvidenceFilter(candidate:EvidenceCandidate,filter:EvidenceFilter):boolean{
 const p=evidenceProgress(candidate);
 switch(filter){
  case 'all':return true;
  case 'actionable':return p.missing+p.followUp+p.awaitingMe>0;
  case 'waiting':return p.awaitingColleague>0;
  case 'reviewed':return p.confirmed===evidenceKinds.length;
 }
}
