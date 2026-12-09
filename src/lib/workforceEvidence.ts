import type {ProjectScope,WorkforceProject} from './workforceProjectRegister';
export const evidenceKinds=[
 {key:'demand',label:'Skills demand',detail:'Dated employer requirements and independent labour-market evidence.'},
 {key:'curriculum',label:'Curriculum and quality',detail:'Competency objectives, delivery specification and applicable approvals.'},
 {key:'partner',label:'Partner authority',detail:'Verified institutional identity, authority and proposed responsibilities.'},
 {key:'funding',label:'Funding feasibility',detail:'Reviewed cost assumptions, eligibility and separately authorised financial commitments.'},
 {key:'safeguarding',label:'Safeguarding and access',detail:'Age-appropriate support, accessibility, consent and safety arrangements.'},
 {key:'delivery',label:'Delivery resources',detail:'Tutor competency, rooms, equipment, timetable and contingency planning.'},
 {key:'outcomes',label:'Outcome measurement',detail:'Baseline, denominators, completion measures and follow-up methodology.'}
] as const;
export type EvidenceKind=typeof evidenceKinds[number]['key'];
export type EvidenceState='reviewed'|'needs_action'|'withdrawn';
export type EvidenceItem={evidence_kind:EvidenceKind;revision:number;project_revision:number;state:EvidenceState;reviewed_at:string;valid_until:string|null};
export type EvidenceSnapshot={enabled:boolean;evaluated_on:string;items:EvidenceItem[]};
export type EvidenceDecision={kind:EvidenceKind;revision:number;state:EvidenceState;validUntil:string|null};
const exact=(v:unknown,keys:readonly string[]):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const integer=(v:unknown,min=1,max=2147483647):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=min&&v<=max;
const state=(v:unknown):v is EvidenceState=>v==='reviewed'||v==='needs_action'||v==='withdrawn';
const kind=(v:unknown):v is EvidenceKind=>evidenceKinds.some(k=>k.key===v);
const stamp=(v:unknown):v is string=>typeof v==='string'&&v.length<=64&&Number.isFinite(Date.parse(v))&&/(Z|[+-]\d\d:\d\d)$/.test(v);
export function evidenceDate(v:unknown):v is string{
 if(typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(v))return false;
 const t=Date.parse(v+'T00:00:00Z');
 return Number.isFinite(t)&&new Date(t).toISOString().slice(0,10)===v;
}
export function reviewValidUntil(v:unknown,today:string){
 if(!evidenceDate(v)||!evidenceDate(today))return false;
 const days=(Date.parse(v+'T00:00:00Z')-Date.parse(today+'T00:00:00Z'))/86400000;
 return days>=0&&days<=365;
}
export function readEvidenceSnapshot(v:unknown,scope:ProjectScope,project:WorkforceProject):EvidenceSnapshot|null{
 if(!exact(v,['version','tenant','actor','role','project','project_revision','evaluated_on','enabled','items'])||v.version!=='unipathway-workforce-evidence-v1'||v.tenant!==scope.tenant||v.actor!==scope.actor||v.role!==scope.role||v.project!==project.id||typeof v.enabled!=='boolean'||!evidenceDate(v.evaluated_on)||!Array.isArray(v.items)||v.items.length>evidenceKinds.length)return null;
 if(!v.enabled)return v.project_revision===null&&v.items.length===0?{enabled:false,evaluated_on:v.evaluated_on,items:[]}:null;
 if(v.project_revision!==project.revision)return null;
 const seen=new Set<EvidenceKind>();
 for(const r of v.items){
  if(!exact(r,['evidence_kind','revision','project_revision','state','reviewed_at','valid_until'])||!kind(r.evidence_kind)||seen.has(r.evidence_kind)||!integer(r.revision)||!integer(r.project_revision,1,project.revision)||!state(r.state)||!stamp(r.reviewed_at)||(r.state==='reviewed'?!evidenceDate(r.valid_until):r.valid_until!==null))return null;
  seen.add(r.evidence_kind);
 }
 return {enabled:true,evaluated_on:v.evaluated_on,items:v.items as EvidenceItem[]};
}
export function readEvidenceReceipt(v:unknown,project:WorkforceProject,decision:EvidenceDecision){
 return exact(v,['project','project_revision','evidence_kind','revision','state','valid_until'])&&v.project===project.id&&v.project_revision===project.revision&&v.evidence_kind===decision.kind&&v.revision===decision.revision+1&&v.state===decision.state&&v.valid_until===decision.validUntil;
}
export function evidenceStatus(item:EvidenceItem|undefined,project:WorkforceProject,today:string){
 if(!item)return 'Not recorded';
 if(item.state==='needs_action')return 'Action required';
 if(item.state==='withdrawn')return 'Withdrawn';
 if(!item.valid_until||item.valid_until<today)return 'Expired';
 if(item.project_revision!==project.revision)return 'Reconfirm at current stage';
 return 'Review recorded';
}
export function evidenceReviewSummary(snapshot:EvidenceSnapshot,project:WorkforceProject){
 return evidenceKinds.map(k=>({...k,item:snapshot.items.find(x=>x.evidence_kind===k.key),status:evidenceStatus(snapshot.items.find(x=>x.evidence_kind===k.key),project,snapshot.evaluated_on)}));
}
