export type CoachRole='student'|'centre_director'|'programme_leader';
export type CoachPart='part1'|'part2'|'part3';
export const coachPrompts:Record<CoachPart,string>={part1:'Describe a skill you studied recently and explain what you enjoyed.',part2:'Describe a useful skill you learned, what made it challenging, and why it matters.',part3:'Discuss how technology is changing adult learning. Give reasons and an example.'};
export const coachFields=['organisation','word_choice','grammar','next_step','practice_question'] as const;
export type CoachFeedback=Record<typeof coachFields[number],string>;
export type CoachLearner={id:string;name:string;approved:boolean;revision:number};
export type CoachWorkspace={tenant_id:string;actor_id:string;role:CoachRole;enabled:boolean;eligible:boolean;daily_limit:number|null;participants:CoachLearner[]};
const uuid=(v:unknown):v is string=>typeof v==='string'&&/^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i.test(v);
export const coachRole=(r:string):r is CoachRole=>['student','centre_director','programme_leader'].includes(r);
export function readCoachWorkspace(v:unknown,t:string,a:string,r:CoachRole):CoachWorkspace{
 const w=v as CoachWorkspace;
 if(!w||w.tenant_id!==t||w.actor_id!==a||w.role!==r||typeof w.enabled!=='boolean'||typeof w.eligible!=='boolean'||!Array.isArray(w.participants)||w.participants.length>500||(!w.enabled&&(w.eligible||w.participants.length||w.daily_limit!==null))||(w.enabled&&(!Number.isInteger(w.daily_limit)||w.daily_limit!<1||w.daily_limit!>5))||(r==='student'&&w.participants.length)||(r!=='student'&&w.eligible))throw Error('Unverified coaching scope');
 const seen=new Set<string>();for(const p of w.participants){if(!p||!uuid(p.id)||seen.has(p.id)||typeof p.name!=='string'||typeof p.approved!=='boolean'||!Number.isInteger(p.revision)||p.revision<0||p.approved&&p.revision===0)throw Error('Unverified participant');seen.add(p.id);}
 return w;
}
export function readCoachResult(value:unknown,request:string):CoachFeedback{
 const r=value as {request_id?:unknown;kind?:unknown;feedback?:Record<string,unknown>}|null;
 if(!r||r.request_id!==request||r.kind!=='formative_transcript_feedback'||!r.feedback||Object.keys(r.feedback).length!==coachFields.length||coachFields.some(k=>typeof r.feedback?.[k]!=='string'||!String(r.feedback[k]).trim()||String(r.feedback[k]).length>600))throw Error('Unverified coaching response');
 return Object.fromEntries(coachFields.map(k=>[k,String(r.feedback![k]).trim()])) as CoachFeedback;
}
export const validTranscript=(v:string)=>v.trim().length>=40&&v.trim().length<=2500&&!/https?:\/\/|[\w.+-]+@[\w.-]+\.[a-z]{2,}|\b\d{8,}\b/i.test(v);
