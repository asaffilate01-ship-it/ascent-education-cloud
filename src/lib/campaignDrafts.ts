export const campaignAudiences=['prospective_opt_in','enrolled_opt_in','alumni_opt_in'] as const;
export type CampaignAudience=typeof campaignAudiences[number];
export const audienceLabels:Record<CampaignAudience,string>={prospective_opt_in:'Prospective learners with verified opt-in',enrolled_opt_in:'Enrolled learners with verified opt-in',alumni_opt_in:'Alumni with verified opt-in'};
export type CampaignInput={tenant_id:string;campaign_id:string;revision:number;name:string;subject:string;body:string;audience:CampaignAudience;consent_ref:string};
export type CampaignDraft=CampaignInput & {id:string;created_by:string;created_at:string};
export type CampaignReviewInput={tenant_id:string;campaign_id:string;draft_id:string;decision:'accepted_for_planning'|'changes_requested';review_ref:string};
export type CampaignReview=CampaignReviewInput & {id:string;reviewed_by:string;reviewed_at:string};
export type CampaignForm=Pick<CampaignInput,'name'|'subject'|'body'|'audience'|'consent_ref'>;
export const emptyCampaign=():CampaignForm=>({name:'',subject:'',body:'',audience:'prospective_opt_in',consent_ref:''});
const uuid=(v:unknown):v is string=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
const date=(v:unknown):v is string=>typeof v==='string'&&/(Z|[+-]\d\d:\d\d)$/.test(v)&&Number.isFinite(Date.parse(v));
const exact=(v:unknown,keys:string[]):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const text=(v:unknown,max:number,single=false):v is string=>typeof v==='string'&&v.trim().length>0&&v.length<=max&&(!single||!Array.from(v).some(c=>c.charCodeAt(0)<32||c.charCodeAt(0)===127));
export const campaignRef=(v:unknown):v is string=>typeof v==='string'&&/^[A-Za-z0-9._:-]{1,100}$/.test(v);
export function validCampaign(v:unknown,requiresRef=true):v is CampaignForm{
 if(!v||typeof v!=='object')return false;
 const r=v as Record<string,unknown>;
 return text(r.name,120,true)&&text(r.subject,180,true)&&text(r.body,10000)&&campaignAudiences.includes(r.audience as CampaignAudience)&&(!requiresRef||campaignRef(r.consent_ref));
}
export function verifyCampaignHistory(drafts:unknown,reviews:unknown,tenant:string){
 if(!Array.isArray(drafts)||!Array.isArray(reviews)||drafts.length>10000||reviews.length>10000)throw Error('Invalid campaign snapshot');
 const ids=new Set<string>(),groups=new Map<string,CampaignDraft[]>(),byId=new Map<string,CampaignDraft>(),byReview=new Map<string,CampaignReview>();
 for(const d of drafts){
  if(!exact(d,['id','tenant_id','campaign_id','revision','name','subject','body','audience','consent_ref','created_by','created_at'])||d.tenant_id!==tenant||!uuid(d.id)||ids.has(d.id)||!uuid(d.campaign_id)||!uuid(d.created_by)||!date(d.created_at)||typeof d.revision!=='number'||!Number.isSafeInteger(d.revision)||d.revision<1||d.revision>10000||!validCampaign(d))throw Error('Invalid campaign draft');
  const row=d as unknown as CampaignDraft;ids.add(row.id);byId.set(row.id,row);
  const group=groups.get(row.campaign_id)||[];group.push(row);groups.set(row.campaign_id,group);
 }
 for(const group of groups.values()){group.sort((a,b)=>a.revision-b.revision);if(group.some((r,i)=>r.revision!==i+1))throw Error('Missing or duplicate revision')}
 for(const r of reviews){
  if(!exact(r,['id','tenant_id','campaign_id','draft_id','decision','review_ref','reviewed_by','reviewed_at'])||r.tenant_id!==tenant||!uuid(r.id)||ids.has(r.id)||!uuid(r.draft_id)||byReview.has(r.draft_id)||!uuid(r.reviewed_by)||!date(r.reviewed_at)||!campaignRef(r.review_ref)||(r.decision!=='accepted_for_planning'&&r.decision!=='changes_requested'))throw Error('Invalid campaign review');
  const draft=byId.get(r.draft_id);
  if(!draft||draft.campaign_id!==r.campaign_id||draft.created_by===r.reviewed_by||Date.parse(r.reviewed_at)<Date.parse(draft.created_at))throw Error('Independent review required');
  ids.add(r.id);byReview.set(r.draft_id,r as unknown as CampaignReview);
 }
 return {groups,latest:[...groups.values()].map(g=>g[g.length-1]).sort((a,b)=>b.created_at.localeCompare(a.created_at)),reviews:byReview};
}
export function campaignExport(draft:CampaignForm){
 if(!validCampaign(draft,false))throw Error('Invalid campaign draft');
 return ['UNIPATHWAY — DRAFT ONLY — NOT APPROVED FOR DISPATCH','Campaign: '+draft.name,'Audience: '+audienceLabels[draft.audience],'Subject: '+draft.subject,'',''+draft.body,'','Verify recipient-specific consent, exclusions, claims, sender identity and unsubscribe handling before any dispatch.'].join('\n');
}
export const campaignDraftsEnabled=()=>import.meta.env.VITE_UNIPATHWAY_CAMPAIGN_DRAFTS_ENABLED==='true'&&import.meta.env.VITE_UNIPATHWAY_INSTITUTIONAL_AUTH_ENABLED==='true';
