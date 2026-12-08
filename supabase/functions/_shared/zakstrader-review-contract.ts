/** Public academic projection only. No fees, market orders, roster, credentials or attendance. */
export const REVIEW_VERSION='unipathway-zakstrader-review-v1';
const durations:Record<string,number>={foundation:4,trading:12,crypto:8,energy:8,forex:8,derivatives:8,risk:8,quant:12,banking:12,advanced:24,complete:36};
const activities=['concept','guided','applied'] as const;
type Activity=typeof activities[number];
const units=['ethics','accounting','math','macro','equity','microstructure','fx','crypto','commodities','energy','bonds','derivatives','valuation','comps','ma','lbo','capital','restructuring','portfolio','risk','performance','quant','ai','capstone','crypto-book','crypto-custody','crypto-funding','energy-oil','energy-curve','energy-power'];
const tutorRoles=['Lead financial markets tutor','Crypto specialist','Energy specialist','Derivatives and risk tutor','Investment banking tutor','Quant and AI tutor'];
const labs=['Learn','Trading lab','Global floor','Contracts','Modelling','Analyst bank','Deal lab','Portfolio risk'];
type Row=Record<string,unknown>;
const record=(x:unknown):x is Row=>!!x&&typeof x==='object'&&!Array.isArray(x);
const exact=(x:unknown,keys:readonly string[]):x is Row=>record(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.prototype.hasOwnProperty.call(x,k));
const string=(x:unknown,max:number):x is string=>typeof x==='string'&&x.length>=1&&x.length<=max&&!Array.from(x).some(c=>c.charCodeAt(0)<32||c.charCodeAt(0)===127);
export const reviewProgrammeId=(x:unknown):x is string=>typeof x==='string'&&Object.prototype.hasOwnProperty.call(durations,x);
export type ReviewSession={id:string;session:number;moduleId:string;tutorRole:string;lab:string;durationMinutes:90;activity:Activity};
export type ReviewWeek={week:number;theme:string;sessions:ReviewSession[]};
export type SchemeReview={version:typeof REVIEW_VERSION;status:'draft-not-published';market:'PK';programmeId:string;title:string;durationWeeks:number;weeks:ReviewWeek[];capstone:{title:string;task:string;evidence:string[]}};
/** Strict browser and server receipt validation; never return a partially valid plan. */
export function readSchemeReview(value:unknown,expected:string):SchemeReview|null{
 if(!reviewProgrammeId(expected)||!exact(value,['version','status','market','programmeId','title','durationWeeks','weeks','capstone'])||value.version!==REVIEW_VERSION||value.status!=='draft-not-published'||value.market!=='PK'||value.programmeId!==expected||!string(value.title,160)||value.durationWeeks!==durations[expected]||!Array.isArray(value.weeks)||value.weeks.length!==durations[expected])return null;
 const cap=value.capstone;
 if(!exact(cap,['title','task','evidence'])||!string(cap.title,200)||!string(cap.task,1500)||!Array.isArray(cap.evidence)||cap.evidence.length<3||cap.evidence.length>10||!cap.evidence.every(e=>string(e,500)))return null;
 for(let i=0;i<value.weeks.length;i++){
  const w:unknown=value.weeks[i];
  if(!exact(w,['week','theme','sessions'])||w.week!==i+1||!string(w.theme,200)||!Array.isArray(w.sessions)||w.sessions.length!==3)return null;
  for(let j=0;j<3;j++){
   const s:unknown=w.sessions[j];
   if(!exact(s,['id','session','moduleId','tutorRole','lab','durationMinutes','activity'])||s.id!==expected+'-w'+(i+1)+'-s'+(j+1)||s.session!==j+1||typeof s.moduleId!=='string'||!units.includes(s.moduleId)||typeof s.tutorRole!=='string'||!tutorRoles.includes(s.tutorRole)||typeof s.lab!=='string'||!labs.includes(s.lab)||s.durationMinutes!==90||s.activity!==activities[j])return null;
  }
 }
 return value as unknown as SchemeReview;
}
/** Call only after the complete provider manifest passes its independent validator. */
export function projectValidatedScheme(scheme:unknown,programmeId:string):SchemeReview|null{
 if(!reviewProgrammeId(programmeId)||!record(scheme)||!Array.isArray(scheme.courses))return null;
 const course:unknown=scheme.courses.find(c=>record(c)&&c.id===programmeId);
 if(!record(course))return null;
 return readSchemeReview({version:REVIEW_VERSION,status:'draft-not-published',market:'PK',programmeId,title:course.title,durationWeeks:course.durationWeeks,weeks:course.weeks,capstone:course.capstone},programmeId);
}
