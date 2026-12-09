type Row=Record<string,unknown>;
const record=(x:unknown):x is Row=>!!x&&typeof x==='object'&&!Array.isArray(x);
const exact=(x:unknown,keys:string[]):x is Row=>record(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const id=(x:unknown):x is string=>typeof x==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(x);
const timestamp=(x:unknown):x is string=>typeof x==='string'&&x.length<=64&&Number.isFinite(Date.parse(x))&&/(Z|[+-]\d\d:\d\d)$/.test(x);
export type InboxScope={tenant:string;actor:string;role:'admissions_admin'|'centre_director'};
export type InboxItem={id:string;sender_suffix:string;kind:'text'|'opt_out';body:string;received_at:string;reviewed_at:string|null};
export type InboxSnapshot={enabled:boolean;items:InboxItem[]};
export function parsePrivateInbox(raw:unknown,scope:InboxScope):InboxSnapshot|null{
 if(!exact(raw,['tenant','actor','role','enabled','items'])||raw.tenant!==scope.tenant||raw.actor!==scope.actor||raw.role!==scope.role||typeof raw.enabled!=='boolean'||!Array.isArray(raw.items)||raw.items.length>51||(!raw.enabled&&raw.items.length))return null;
 const seen=new Set<string>();
 for(const r of raw.items){
  if(!exact(r,['id','sender_suffix','kind','body','received_at','reviewed_at'])||!id(r.id)||seen.has(r.id)||typeof r.sender_suffix!=='string'||!/^••••\d{4}$/.test(r.sender_suffix)||(r.kind!=='text'&&r.kind!=='opt_out')||typeof r.body!=='string'||!r.body.length||r.body.length>2000||(r.kind==='opt_out'&&r.body!=='Contact opt-out requested.')||!timestamp(r.received_at)||(r.reviewed_at!==null&&!timestamp(r.reviewed_at)))return null;
  seen.add(r.id);
 }
 return {enabled:raw.enabled,items:raw.items as InboxItem[]};
}
