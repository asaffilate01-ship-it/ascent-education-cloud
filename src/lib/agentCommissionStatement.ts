import {governanceId} from './agentGovernanceSnapshot';
import {parsePaisa} from './centreFeeCommissions';
export const statementStatuses=['pending_owner_approval','approved','paid','disputed'] as const;
export type StatementStatus=typeof statementStatuses[number];
export type StatementLine={id:string;agent_name:string|null;event_kind:'settlement'|'refund';signed_pkr:string;status:StatementStatus;verified_at:string;reviewed:boolean};
export type Statement={enabled:boolean;count:number;items:StatementLine[];totals:{approved:string;paid:string;pending:string|null;disputed:string|null}|null};
type Scope={tenant:string;actor:string;role:string;month:string};
const record=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
export function signedPaisa(value:unknown):bigint|null{
 if(typeof value!=='string'||value.length>24)return null;
 try{return value.startsWith('-')?-parsePaisa(value.slice(1)):parsePaisa(value);}catch{return null;}
}
export function pakistanStatementMonth(now=new Date()):string{
 const parts=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Karachi',year:'numeric',month:'2-digit'}).formatToParts(now);
 return parts.find(p=>p.type==='year')?.value+'-'+parts.find(p=>p.type==='month')?.value;
}
export function readAgentStatement(value:unknown,scope:Scope):Statement|null{
 if(!['agent','centre_director','finance_officer'].includes(scope.role)||!record(value)||value.tenant!==scope.tenant||value.actor!==scope.actor||value.role!==scope.role||value.month!==scope.month+'-01'||typeof value.enabled!=='boolean')return null;
 if(!value.enabled)return {enabled:false,count:0,items:[],totals:null};
 const count=value.count,totals=value.totals,items=value.items,agent=scope.role==='agent';
 if(typeof count!=='number'||!Number.isSafeInteger(count)||count<0||!Array.isArray(items)||items.length!==Math.min(count,101)||!record(totals)||
 signedPaisa(totals.approved)===null||signedPaisa(totals.paid)===null||(agent?(totals.pending!==null||totals.disputed!==null):(signedPaisa(totals.pending)===null||signedPaisa(totals.disputed)===null)))return null;
 const parsed:StatementLine[]=[];
 for(const row of items){
  if(!record(row)||!governanceId(row.id)||!statementStatuses.includes(row.status as StatementStatus)||typeof row.reviewed!=='boolean'||
   (agent?(row.agent_name!==null||!['approved','paid'].includes(String(row.status))):typeof row.agent_name!=='string'||row.agent_name.length>200)||
   !['settlement','refund'].includes(String(row.event_kind))||typeof row.verified_at!=='string'||!Number.isFinite(Date.parse(row.verified_at)))return null;
  const amount=signedPaisa(row.signed_pkr);
  if(amount===null||amount===0n||(row.event_kind==='refund'?amount>=0n:amount<=0n)||pakistanStatementMonth(new Date(row.verified_at))!==scope.month)return null;
  // Explicit projection, never retain unrecognised private fields.
  parsed.push({id:row.id,agent_name:row.agent_name as string|null,event_kind:row.event_kind as StatementLine['event_kind'],signed_pkr:row.signed_pkr as string,status:row.status as StatementStatus,verified_at:row.verified_at,reviewed:row.reviewed});
 }
 if(new Set(parsed.map(r=>r.id)).size!==parsed.length)return null;
 if(count<=101){
  for(const [status,key] of [['approved','approved'],['paid','paid'],['pending_owner_approval','pending'],['disputed','disputed']] as const){
   if(totals[key]!==null&&parsed.filter(r=>r.status===status).reduce((n,r)=>n+signedPaisa(r.signed_pkr)!,0n)!==signedPaisa(totals[key]))return null;
  }
 }
 return {enabled:true,count,items:parsed,totals:{approved:totals.approved as string,paid:totals.paid as string,pending:totals.pending as string|null,disputed:totals.disputed as string|null}};
}
