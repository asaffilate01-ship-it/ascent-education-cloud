export type CommunityRole='student'|'lecturer'|'programme_leader'|'centre_director';
export type CommunityScope={tenantId:string;actorId:string;role:CommunityRole};
export type Space={id:string;title:string;code:string|null};
type State='pending'|'approved'|'rejected';
export type Topic={id:string;title:string;content:string;created_at:string|null;is_pinned:boolean;is_locked:boolean;moderation_status:State;mine:boolean;reply_count:number};
export type Reply={id:string;thread_id:string;content:string;created_at:string|null;moderation_status:State;mine:boolean;is_solution:boolean};
export type CommunitySnapshot={contract:'uni-community.v1';tenant_id:string;actor_id:string;role:CommunityRole;module_id:string|null;thread_id:string|null;enabled:boolean;can_moderate:boolean;spaces:Space[];topics:Topic[];selected:Topic|null;replies:Reply[]};
export type CommunityAction='post'|'reply'|'approve_thread'|'reject_thread'|'approve_reply'|'reject_reply'|'pin'|'unpin'|'lock'|'unlock'|'solution'|'unsolution';
const bad=()=>{throw Error('Community response could not be verified');};
const record=(v:unknown):Record<string,unknown>=>v&&typeof v==='object'&&!Array.isArray(v)?v as Record<string,unknown>:bad();
const id=(v:unknown):v is string=>typeof v==='string'&&/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(v);
const text=(v:unknown,max:number):v is string=>typeof v==='string'&&!!v.trim()&&v.length<=max;
const state=(v:unknown):v is State=>v==='pending'||v==='approved'||v==='rejected';
const date=(v:unknown)=>v===null||typeof v==='string'&&Number.isFinite(Date.parse(v));
const unique=(rows:unknown,max:number,check:(v:unknown)=>{id:string})=>{
 if(!Array.isArray(rows)||rows.length>max)return bad();
 const seen=new Set<string>();
 return rows.map(row=>{const item=check(row);if(seen.has(item.id))return bad();seen.add(item.id);return item;});
};
function topic(v:unknown,moderator:boolean):Topic{
 const x=record(v);
 if(!id(x.id)||!text(x.title,160)||!text(x.content,4000)||!date(x.created_at)||typeof x.is_pinned!=='boolean'||typeof x.is_locked!=='boolean'||!state(x.moderation_status)||typeof x.mine!=='boolean'||!Number.isSafeInteger(x.reply_count)||Number(x.reply_count)<0||(!moderator&&!x.mine&&x.moderation_status!=='approved'))return bad();
 return {id:x.id,title:x.title,content:x.content,created_at:x.created_at as string|null,is_pinned:x.is_pinned,is_locked:x.is_locked,moderation_status:x.moderation_status,mine:x.mine,reply_count:Number(x.reply_count)};
}
export function readCommunitySnapshot(value:unknown,scope:CommunityScope,moduleId:string|null,threadId:string|null):CommunitySnapshot{
 const x=record(value);
 if(x.contract!=='uni-community.v1'||x.tenant_id!==scope.tenantId||x.actor_id!==scope.actorId||x.role!==scope.role||x.module_id!==moduleId||x.thread_id!==threadId||typeof x.enabled!=='boolean'||x.can_moderate!==(x.enabled&&scope.role!=='student'))return bad();
 const moderator=x.can_moderate===true;
 const spaces=unique(x.spaces,200,v=>{const s=record(v);if(!id(s.id)||!text(s.title,500)||(s.code!==null&&typeof s.code!=='string'))return bad();return {id:s.id,title:s.title,code:s.code as string|null};}) as Space[];
 if(moduleId&&!spaces.some(s=>s.id===moduleId))return bad();
 const topics=unique(x.topics,50,v=>topic(v,moderator)) as Topic[];
 const selected=x.selected===null?null:topic(x.selected,moderator);
 const replies=unique(x.replies,100,v=>{const q=record(v);if(!id(q.id)||q.thread_id!==threadId||!id(q.thread_id)||!text(q.content,4000)||!date(q.created_at)||!state(q.moderation_status)||typeof q.mine!=='boolean'||typeof q.is_solution!=='boolean'||(!moderator&&!q.mine&&q.moderation_status!=='approved'))return bad();return {id:q.id,thread_id:q.thread_id,content:q.content,created_at:q.created_at as string|null,moderation_status:q.moderation_status,mine:q.mine,is_solution:q.is_solution};}) as Reply[];
 if((!x.enabled||!moduleId)&&(topics.length||selected||replies.length)||(!threadId&&(selected||replies.length))||(x.enabled&&threadId&&selected?.id!==threadId))return bad();
 return {contract:'uni-community.v1',tenant_id:scope.tenantId,actor_id:scope.actorId,role:scope.role,module_id:moduleId,thread_id:threadId,enabled:x.enabled,can_moderate:moderator,spaces,topics,selected,replies};
}
export function verifyCommunityAction(value:unknown,scope:CommunityScope,moduleId:string,action:CommunityAction,expectedId:string){
 const x=record(value);
 if(x.contract!=='uni-community-action.v1'||x.tenant_id!==scope.tenantId||x.actor_id!==scope.actorId||x.module_id!==moduleId||x.action!==action||x.id!==expectedId||!state(x.moderation_status))return bad();
 return x.moderation_status;
}
