type Row=Record<string,unknown>;
const exact=(v:unknown,keys:string[]):v is Row=>!!v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.prototype.hasOwnProperty.call(v,k));
export const vacancyId=(v:unknown):v is string=>typeof v==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(v);
const text=(v:unknown,min:number,max:number):v is string=>typeof v==='string'&&v.trim().length>=min&&v.length<=max;
const kind=(v:unknown):v is 'job'|'internship'=>v==='job'||v==='internship';
const stamp=(v:unknown):v is string=>typeof v==='string'&&v.length<=64&&Number.isFinite(Date.parse(v))&&/(Z|[+-]\d\d:\d\d)$/.test(v);
export function vacancyDate(v:unknown):v is string{if(typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(v))return false;const t=Date.parse(v+'T00:00:00Z');return Number.isFinite(t)&&new Date(t).toISOString().slice(0,10)===v;}
export function pakistanToday(now=Date.now()){const parts=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Karachi',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now);return ['year','month','day'].map(k=>parts.find(p=>p.type===k)?.value||'').join('-');}
export type PublicVacancy={id:string;title:string;employer_label:string;city:string;summary:string;kind:'job'|'internship';expires_on:string;published_at:string};
type Eligible={id:string;title:string;kind:'job'|'internship';application_deadline:string|null};
type Post={id:string;title:string;kind:'job'|'internship';expires_on:string;published_at:string;withdrawn_at:string|null};
export type VacancyReview={enabled:boolean;eligible:Eligible[];posts:Post[]};
export function readPublicVacancies(value:unknown,today=pakistanToday()):PublicVacancy[]|null{
 if(!vacancyDate(today)||!exact(value,['version','items'])||value.version!=='unipathway-public-vacancies-v1'||!Array.isArray(value.items)||value.items.length>51)return null;
 const ids=new Set<string>(),rows:PublicVacancy[]=[];
 for(const r of value.items){
  if(!exact(r,['id','title','employer_label','city','summary','kind','expires_on','published_at'])||!vacancyId(r.id)||ids.has(r.id)||!text(r.title,5,160)||!text(r.employer_label,2,160)||!text(r.city,2,100)||!text(r.summary,25,1500)||!kind(r.kind)||!vacancyDate(r.expires_on)||!stamp(r.published_at))return null;
  ids.add(r.id);
  if(r.expires_on>=today)rows.push(r as unknown as PublicVacancy);
 }
 return rows;
}
export function readVacancyReview(value:unknown,scope:{tenant:string;actor:string}):VacancyReview|null{
 if(!exact(value,['tenant','actor','enabled','eligible','posts'])||value.tenant!==scope.tenant||value.actor!==scope.actor||typeof value.enabled!=='boolean'||!Array.isArray(value.eligible)||value.eligible.length>51||!Array.isArray(value.posts)||value.posts.length>51||(!value.enabled&&value.eligible.length))return null;
 const eligibleIds=new Set<string>(),postIds=new Set<string>();
 for(const r of value.eligible){
  if(!exact(r,['id','title','kind','application_deadline'])||!vacancyId(r.id)||eligibleIds.has(r.id)||!text(r.title,1,500)||!kind(r.kind)||(r.application_deadline!==null&&!vacancyDate(r.application_deadline)))return null;
  eligibleIds.add(r.id);
 }
 for(const r of value.posts){
  if(!exact(r,['id','title','kind','expires_on','published_at','withdrawn_at'])||!vacancyId(r.id)||postIds.has(r.id)||!text(r.title,5,160)||!kind(r.kind)||!vacancyDate(r.expires_on)||!stamp(r.published_at)||(r.withdrawn_at!==null&&!stamp(r.withdrawn_at)))return null;
  postIds.add(r.id);
 }
 return {enabled:value.enabled,eligible:value.eligible as Eligible[],posts:value.posts as Post[]};
}
