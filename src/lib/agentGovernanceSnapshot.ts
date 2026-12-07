/** Fail closed on malformed or out-of-scope governance RPC snapshots. */
export type Nomination={id:string;name:string;city:string;parent_id:string;link_id:string|null;referral_count:number|null;recorded_enrolments:number|null};
export type Candidate={id:string;student_name:string;programme:string;agent_id:string;enrolled_verified:boolean;contract_ready:boolean;attribution_locked:boolean};
export type SubagentSnapshot={enabled:boolean;nominations:Nomination[];linked_as_subagent:boolean};
export type FinanceSnapshot={enabled:boolean;candidates:Candidate[]};
type Scope={tenant:string;actor:string;role:string};
const record=(value:unknown):value is Record<string,unknown>=>!!value&&typeof value==='object'&&!Array.isArray(value);
export const governanceId=(value:unknown):value is string=>typeof value==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
const count=(value:unknown):value is number=>typeof value==='number'&&Number.isSafeInteger(value)&&value>=0;
const text=(value:unknown,max:number):value is string=>typeof value==='string'&&value.length<=max;
const scoped=(value:unknown,scope:Scope):value is Record<string,unknown>=>record(value)&&value.tenant===scope.tenant&&value.actor===scope.actor&&typeof value.enabled==='boolean';
function rows<T extends {id:string}>(value:unknown,check:(row:unknown)=>row is T):T[]|null{
 if(!Array.isArray(value)||value.length>101||!value.every(check)||new Set(value.map(row=>row.id)).size!==value.length)return null;
 return value;
}
export function readSubagentSnapshot(value:unknown,scope:Scope):SubagentSnapshot|null{
 if(!['agent','centre_director'].includes(scope.role)||!scoped(value,scope))return null;
 if(value.enabled===false)return {enabled:false,nominations:[],linked_as_subagent:false};
 if(typeof value.linked_as_subagent!=='boolean')return null;
 const nominations=rows(value.nominations,(row):row is Nomination=>record(row)&&governanceId(row.id)&&governanceId(row.parent_id)&&
  (scope.role!=='agent'||row.parent_id===scope.actor)&&text(row.name,160)&&text(row.city,100)&&
  (row.link_id===null?row.referral_count===null&&row.recorded_enrolments===null:
   governanceId(row.link_id)&&count(row.referral_count)&&count(row.recorded_enrolments)));
 return nominations?{enabled:true,nominations,linked_as_subagent:value.linked_as_subagent}:null;
}
export function readFinanceSnapshot(value:unknown,scope:Scope):FinanceSnapshot|null{
 if(!['finance_officer','centre_director'].includes(scope.role)||!scoped(value,scope))return null;
 if(value.enabled===false)return {enabled:false,candidates:[]};
 const candidates=rows(value.candidates,(row):row is Candidate=>record(row)&&governanceId(row.id)&&governanceId(row.agent_id)&&
  text(row.student_name,120)&&text(row.programme,160)&&typeof row.enrolled_verified==='boolean'&&typeof row.contract_ready==='boolean'&&typeof row.attribution_locked==='boolean');
 return candidates?{enabled:true,candidates}:null;
}
