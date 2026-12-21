import {useEffect,useRef,useState} from 'react';
import DashboardLayout from '@/components/layout/DashboardLayout';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {Textarea} from '@/components/ui/textarea';
import {useAuth} from '@/contexts/AuthContext';
import {downloadText} from '@/lib/downloadText';
import {pagedRows} from '@/lib/pagedRows';
import {campaignClient} from '@/integrations/supabase/campaign-types';
import {audienceLabels,campaignAudiences,campaignDraftsEnabled,campaignExport,campaignRef,emptyCampaign,validCampaign,verifyCampaignHistory,type CampaignForm,type CampaignAudience,type CampaignDraft,type CampaignReview,type CampaignInput,type CampaignReviewInput} from '@/lib/campaignDrafts';
const field='mt-1 min-h-11 w-full rounded-md border bg-background px-3 py-2';
export default function EmailCampaigns({webinar=false}:{webinar?:boolean}){
 const {user,loading}=useAuth();
 if(loading)return <DashboardLayout title="Email campaigns"><p role="status">Verifying membership…</p></DashboardLayout>;
 if(!user?.tenantId||!user.roles?.includes(user.role)||(user.role!=='marketing_officer'&&user.role!=='centre_director'))return <DashboardLayout title="Email campaigns"><p role="alert">An approved centre marketing or director account is required. HQ must use an independently authorised centre account to review that centre's campaign records.</p></DashboardLayout>;
 return <Workspace webinar={webinar} key={[user.id,user.tenantId,user.role,webinar].join(':')} tenant={user.tenantId} uid={user.id} director={user.role==='centre_director'}/>;
}
function Workspace({tenant,uid,director,webinar}:{webinar:boolean;tenant:string;uid:string;director:boolean}){
 const enabled=campaignDraftsEnabled();
 const [history,setHistory]=useState<ReturnType<typeof verifyCampaignHistory>|null>(null),[loading,setLoading]=useState(enabled),[error,setError]=useState(''),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false),[refresh,setRefresh]=useState(0);
 const [form,setForm]=useState<CampaignForm>(emptyCampaign),[editing,setEditing]=useState<string|null>(null),[chosen,setChosen]=useState(''),[decision,setDecision]=useState<CampaignReviewInput['decision']>('accepted_for_planning'),[reviewRef,setReviewRef]=useState('');
 const [pending,setPending]=useState<CampaignInput|null>(null),[search,setSearch]=useState('');
 const lock=useRef(false),alive=useRef(true),generation=useRef(0);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;generation.current++;lock.current=false}},[]);
 useEffect(()=>{
  const ticket=++generation.current,current=()=>alive.current&&ticket===generation.current;
  setHistory(null);setLoading(enabled);setError('');
  if(!enabled)return;
  void(async()=>{try{
   const [drafts,reviews]=await Promise.all([pagedRows<CampaignDraft>(()=>campaignClient.from('uni_campaign_drafts').select('*').eq('tenant_id',tenant),current),pagedRows<CampaignReview>(()=>campaignClient.from('uni_campaign_reviews').select('*').eq('tenant_id',tenant),current)]);
   if(!current())return;
   const h=verifyCampaignHistory(drafts,reviews,tenant);setHistory(h);

  }catch{if(current())setError('Campaign records could not be verified. Confirm the managed campaign schema and approved session. Draft export remains local; persistence and review are unavailable.');}finally{if(current())setLoading(false)}})();
  return()=>{generation.current++};
 },[tenant,uid,enabled,refresh]);
 useEffect(()=>{
  if(!history||!pending)return;
  const existing=history.groups.get(pending.campaign_id)?.find(d=>d.revision===pending.revision);
  if(existing&&existing.created_by===uid&&existing.name===pending.name&&existing.subject===pending.subject&&existing.body===pending.body&&existing.audience===pending.audience&&existing.consent_ref===pending.consent_ref){
   setEditing(pending.campaign_id);setPending(null);setNotice('Saved revision confirmed in refreshed history. Nothing was scheduled or sent.');
  }
 },[history,pending,uid]);
 const ready=enabled&&!loading&&!error&&!busy&&!!history;
 const selected=history?.latest.find(d=>d.id===chosen);
 const currentReview=selected?history?.reviews.get(selected.id):undefined;
 const canReview=director&&ready&&!!selected&&!currentReview&&selected.created_by!==uid;
 const setField=<K extends keyof CampaignForm>(key:K,value:CampaignForm[K])=>setForm(v=>({...v,[key]:value}));
 function newDraft(){setForm(emptyCampaign());setEditing(null);setNotice('');setPending(null)}
 function revise(d:CampaignDraft){setForm({name:d.name,subject:d.subject,body:d.body,audience:d.audience,consent_ref:d.consent_ref});setEditing(d.campaign_id);setNotice('');setPending(null)}
 async function save(e:React.FormEvent){
  e.preventDefault();if(director||!ready||lock.current||(!pending&&!validCampaign(form)))return;
  let input:CampaignInput;
  try{input=pending||{...form,tenant_id:tenant,campaign_id:editing||crypto.randomUUID(),revision:editing?(history?.groups.get(editing)?.length||0)+1:1};}catch{setNotice('Unable to create a secure campaign identifier.');return;}
  lock.current=true;setBusy(true);setPending(input);setNotice('');
  try{
   const {data,error}=await campaignClient.from('uni_campaign_drafts').insert(input).select('*').single();
   if(error||!data||data.tenant_id!==tenant||data.campaign_id!==input.campaign_id||data.revision!==input.revision||data.created_by!==uid||data.name!==input.name||data.subject!==input.subject||data.body!==input.body||data.audience!==input.audience||data.consent_ref!==input.consent_ref)throw Error();
   if(alive.current){setPending(null);setEditing(input.campaign_id);setNotice('Draft revision saved. Nothing has been scheduled or sent.');}
  }catch{if(alive.current)setNotice('Save not confirmed. Refresh and inspect existing revisions before retrying the same request.')}
  finally{lock.current=false;if(alive.current){setBusy(false);setRefresh(v=>v+1)}}
 }
 async function review(e:React.FormEvent){
  e.preventDefault();if(!canReview||!selected||!campaignRef(reviewRef.trim())||lock.current)return;
  const input:CampaignReviewInput={tenant_id:tenant,campaign_id:selected.campaign_id,draft_id:selected.id,decision,review_ref:reviewRef.trim()};
  lock.current=true;setBusy(true);setNotice('');
  try{
   const {data,error}=await campaignClient.from('uni_campaign_reviews').insert(input).select('*').single();
   if(error||!data||data.tenant_id!==tenant||data.campaign_id!==input.campaign_id||data.draft_id!==input.draft_id||data.decision!==input.decision||data.review_ref!==input.review_ref||data.reviewed_by!==uid)throw Error();
   if(alive.current){setReviewRef('');setNotice('Independent planning review recorded. This is not permission to dispatch.');}
  }catch{if(alive.current)setNotice('Review not confirmed. Refresh the immutable history before retrying.')}
  finally{lock.current=false;if(alive.current){setBusy(false);setRefresh(v=>v+1)}}
 }
 const visible=history?.latest.filter(d=>(d.name+' '+d.subject).toLowerCase().includes(search.toLowerCase()))||[];
 const accepted=history?.latest.filter(d=>history.reviews.get(d.id)?.decision==='accepted_for_planning').length||0;
 const label=(d:CampaignDraft)=>{const r=history?.reviews.get(d.id);return !r?'Awaiting director review':r.decision==='accepted_for_planning'?'Accepted for planning only':'Changes requested'};
 return <DashboardLayout title={webinar?'Webinar invitations':'Email campaigns'} subtitle="Centre campaign drafting and independent consent review" actions={<Button variant="outline" disabled={!enabled||loading||busy} onClick={()=>setRefresh(v=>v+1)}>Refresh campaigns</Button>}>
  <div className="space-y-5">
   <p className="rounded-xl border bg-card p-4 text-sm">Drafts only. No recipients, addresses, personal learner details, delivery schedules, SMTP dispatch or tracking are stored or activated here. Verify actual recipient consent, opt-outs, approved claims and sender identity independently. Planning review is not send authorisation.</p>
   {!enabled&&<p role="status" className="rounded-lg border p-3 text-sm">Persistent campaign drafts are awaiting managed schema and institutional access acceptance. Marketing staff can still compose and export a local draft. No campaign statistics are available.</p>}
   {loading&&<p role="status">Verifying saved drafts and reviews…</p>}{error&&<p role="alert">{error}</p>}{notice&&<p role="status">{notice}</p>}
   {history&&!loading&&!error&&<div className="grid gap-3 sm:grid-cols-3">{[['Current saved campaigns',history.latest.length],['Accepted for planning',accepted],['Dispatch','Not connected']].map(([l,v])=><div key={l} className="rounded-xl border bg-card p-4"><p className="text-sm text-muted-foreground">{l}</p><p className="text-xl font-semibold">{v}</p></div>)}</div>}
   {webinar&&<section className="rounded-xl border bg-card p-4">
     <h2 className="font-semibold">Plan an online session</h2>
     <p className="my-2 text-sm">Confirm the topic, host, date, Pakistan time and approved registration link before review. Scheduling and delivery are separate.</p>
     {!director&&<Button variant="outline" disabled={busy||!!pending||!!editing||!!form.body||!!form.subject||!!form.name||!!form.consent_ref}
       onClick={()=>setForm({...form,name:'Webinar invitation',subject:'Join our online information session',
       body:'You are invited to an online session with UniPathway.\n\nTopic: \nHost: \nDate and time (Pakistan): \nRegistration link: \n\nPlease contact admissions if you need help joining.'})}>
       Start invitation draft
     </Button>}
   </section>}
   {!director&&<section className="rounded-xl border bg-card p-4 sm:p-6 space-y-4"><div className="flex flex-wrap justify-between gap-3"><h2 className="text-lg font-semibold">{editing?'Prepare new revision':'Compose campaign draft'}</h2><Button variant="outline" disabled={busy||!!pending} onClick={newDraft}>New draft</Button></div>
    <form className="space-y-3" onSubmit={save}><fieldset disabled={busy||!!pending} className="grid gap-3 sm:grid-cols-2">
     <label className="text-sm font-medium">Campaign name<Input required maxLength={120} className="mt-1" value={form.name} onChange={e=>setField('name',e.target.value)}/></label>
     <label className="text-sm font-medium">Audience definition<select className={field} value={form.audience} onChange={e=>setField('audience',e.target.value as CampaignAudience)}>{campaignAudiences.map(a=><option key={a} value={a}>{audienceLabels[a]}</option>)}</select></label>
     <label className="text-sm font-medium sm:col-span-2">Subject<Input required maxLength={180} className="mt-1" value={form.subject} onChange={e=>setField('subject',e.target.value)}/></label>
     <label className="text-sm font-medium sm:col-span-2">Message body<Textarea required rows={9} maxLength={10000} className="mt-1" value={form.body} onChange={e=>setField('body',e.target.value)}/></label>
     <label className="text-sm font-medium sm:col-span-2">Consent and exclusion evidence reference<Input maxLength={100} className="mt-1" value={form.consent_ref} onChange={e=>setField('consent_ref',e.target.value)}/><span className="block text-xs text-muted-foreground">Opaque reference only; required for saved drafts. Never enter a recipient list or private identity record.</span></label>
    </fieldset><div className="flex flex-wrap gap-2"><Button type="submit" disabled={!ready||(!pending&&!validCampaign(form))}>{pending?'Retry same revision':'Save new revision'}</Button><Button type="button" variant="outline" disabled={busy||!validCampaign(form,false)} onClick={()=>downloadText('unipathway-campaign-draft.txt',campaignExport(form))}>Export local draft</Button>{pending&&<Button type="button" variant="outline" disabled={!ready} onClick={()=>{setPending(null);setNotice('Refresh completed. Review saved history before making a replacement revision.');}}>Return to draft after review</Button>}</div></form>
   </section>}
   {history&&!loading&&!error&&<section className="rounded-xl border bg-card p-4 sm:p-6 space-y-4"><h2 className="text-lg font-semibold">Campaign history and independent review</h2><label className="block text-sm font-medium">Find campaign<Input className="mt-1" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Campaign or subject"/></label>
    <div className="grid gap-3 sm:grid-cols-2">{visible.map(d=><article key={d.id} className="min-w-0 space-y-2 rounded-lg border p-4"><h3 className="font-semibold break-words">{d.name}</h3><p className="text-sm break-words">{d.subject}</p><p className="text-sm">{audienceLabels[d.audience]}</p><p className="text-xs text-muted-foreground">Revision {d.revision} · {label(d)}</p><div className="flex flex-wrap gap-2"><Button variant="outline" type="button" disabled={busy} onClick={()=>{setChosen(d.id);setReviewRef('');setDecision('accepted_for_planning')}}>View draft</Button>{!director&&<Button variant="outline" disabled={busy||!!pending} onClick={()=>revise(d)}>Prepare revision</Button>}</div></article>)}</div>{!visible.length&&<p className="text-sm text-muted-foreground">No matching saved drafts.</p>}
    {selected&&<article className="space-y-3 rounded-lg border p-4"><h3 className="font-semibold">{selected.name} · revision {selected.revision}</h3><p className="font-medium">{selected.subject}</p><p className="whitespace-pre-wrap break-words text-sm">{selected.body}</p><p className="text-sm break-all">Consent/exclusion reference: {selected.consent_ref}</p><p className="text-sm">{label(selected)}{currentReview?' · '+currentReview.review_ref:''}</p><details><summary className="cursor-pointer text-sm font-medium">Previous revisions</summary>{history.groups.get(selected.campaign_id)?.map(d=><div key={d.id} className="mt-2 rounded-lg border p-3 text-sm"><p>Revision {d.revision} · {label(d)}</p><p className="font-medium">{d.subject}</p><p className="whitespace-pre-wrap break-words">{d.body}</p></div>)}</details>
     {canReview&&<form className="space-y-3 border-t pt-3" onSubmit={review}><h4 className="font-semibold">Independent director review</h4><p className="text-sm text-muted-foreground">Review the actual consent, exclusions, course and price claims and unsubscribe arrangements separately. Do not approve your own draft.</p><label className="block text-sm font-medium">Decision<select className={field} value={decision} onChange={e=>setDecision(e.target.value as CampaignReviewInput['decision'])}><option value="accepted_for_planning">Accept for planning only</option><option value="changes_requested">Request changes</option></select></label><label className="block text-sm font-medium">Review evidence reference<Input required maxLength={100} className="mt-1" value={reviewRef} onChange={e=>setReviewRef(e.target.value)}/></label><Button type="submit" disabled={!canReview||!campaignRef(reviewRef.trim())}>Record independent review</Button></form>}
    </article>}
   </section>}
  </div>
 </DashboardLayout>;
}
