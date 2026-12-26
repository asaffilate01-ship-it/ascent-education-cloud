import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BriefcaseBusiness, Building2, ClipboardCheck, FileCheck2, ShieldCheck, Users } from 'lucide-react';
import DashboardLayout from '@/components/layout/DashboardLayout';
import { useAuth } from '@/contexts/AuthContext';
import { db } from '@/lib/db';
import {employerPrivacyReady} from '@/lib/employerPrivacyRelease';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';

type Membership={organisation_id:string;unipathway_employer_organisations:{name:string;sector:string;status:string}|null};
type Opportunity={id:string;organisation_id:string;title:string;status:string;opportunity_type:string;city:string|null;role_description:string;created_at:string};
type Application={id:string;tenant_id:string;opportunity_id:string;status:string;applicant_consent_at:string|null};
type CandidateDetail={id:string;tenant_id:string;opportunity_id:string;status:string;applicant_consent_at:string;statement:string|null};
type View='all'|'jobs'|'internships'|'candidates';
export default function EmployerPortal({view='all'}:{view?:View}){
 const {user}=useAuth();
 return <EmployerWorkspace view={view} key={`${view}:${user?.id}:${user?.tenantId}:${user?.role}:${user?.roles?.join('|')}`} />;
}
function EmployerWorkspace({view}:{view:View}){
 const {user}=useAuth();const tenant=user?.tenantId;
 const verifiedRole=!!user&&user.role==='employer_partner'&&user.roles?.includes('employer_partner');
 const generation=useRef(0),detailGeneration=useRef(0);
 const [selectedJob,setSelectedJob]=useState(''),[detail,setDetail]=useState<CandidateDetail|null>(null),[detailBusy,setDetailBusy]=useState(false),[detailError,setDetailError]=useState('');
 const [privacyReady,setPrivacyReady]=useState(false);
 const [members,setMembers]=useState<Membership[]>([]),[opps,setOpps]=useState<Opportunity[]>([]),[applications,setApplications]=useState<Application[]>([]);
 const [loading,setLoading]=useState(true),[error,setError]=useState(''),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false),[refresh,setRefresh]=useState(0);
 const [organisation,setOrganisation]=useState(''),[title,setTitle]=useState(''),[city,setCity]=useState(''),[kind,setKind]=useState(view==='jobs'?'job':'internship'),[summary,setSummary]=useState(''),[safety,setSafety]=useState(''),[stipend,setStipend]=useState('');
 const load=useCallback(async()=>{
  const request=++generation.current;
  const current=()=>request===generation.current;
  detailGeneration.current++;setSelectedJob('');setDetail(null);setDetailBusy(false);setDetailError('');
  setError('');setLoading(true);setMembers([]);setOpps([]);setApplications([]);setPrivacyReady(false);
  if(!user || !tenant||!verifiedRole){setError('An active verified Employer Partner role and centre assignment are required. No applicant records are available.');setLoading(false);return;}
  try{
   const m=await db.from('unipathway_employer_memberships').select('organisation_id,unipathway_employer_organisations(name,sector,status)').eq('tenant_id',tenant).eq('user_id',user.id).eq('status','verified');
   if(!current())return;
   if(m.error)throw new Error('Your employer verification could not be checked, so recruitment is paused. Please try again, or ask the centre for help.');
   const verified=(m.data||[]).filter((x:Membership)=>x.unipathway_employer_organisations?.status==='verified') as Membership[];
   setMembers(verified);
   if(!verified.length){setLoading(false);return;}
   const orgs=verified.map(x=>x.organisation_id);
   const jobs=await db.from('unipathway_employer_opportunities')
    .select('id,organisation_id,title,status,opportunity_type,city,role_description,created_at')
    .eq('tenant_id',tenant).in('organisation_id',orgs).order('created_at',{ascending:false});
   if(!current())return;
   if(jobs.error)throw new Error('Your organisation’s opportunities could not be loaded. Please try again, or ask the centre to check your employer access.');
   if(!Array.isArray(jobs.data)||jobs.data.some((j:Opportunity)=>!orgs.includes(j.organisation_id)||typeof j.id!=='string'||!j.id))throw Error('Opportunity scope could not be verified.');
   const ownJobs=(jobs.data as Opportunity[]).filter(o=>view==='jobs'?o.opportunity_type==='job':
     view==='internships'?['internship','workplace_learning'].includes(o.opportunity_type):true);
   // Never fetch applicant rows for every opportunity in a centre.
   // Query only IDs obtained through this user's verified organisation memberships.
   const opportunityIds=ownJobs.map(job=>job.id);
   let ownApplications:Application[]=[];
   const ready=await employerPrivacyReady(tenant,user.id,'employer_partner');
   if(!current())return;
   if(ready&&opportunityIds.length){
    const apps=await db.from('unipathway_employer_applications')
     .select('id,tenant_id,opportunity_id,status,applicant_consent_at')
     .eq('tenant_id',tenant).in('opportunity_id',opportunityIds);
    if(!current())return;
    if(apps.error)throw new Error('Applications for your opportunities could not be loaded. Please try again, or ask the centre to check your access.');
    if(!Array.isArray(apps.data))throw Error('Applicant records could not be verified.');
    ownApplications=(apps.data as Application[]).filter(a=>a.tenant_id===tenant&&opportunityIds.includes(a.opportunity_id)&&a.status!=='withdrawn'&&typeof a.applicant_consent_at==='string'&&Number.isFinite(Date.parse(a.applicant_consent_at)));
   }
   if(!current())return;
   setOpps(ownJobs);setApplications(ownApplications);setPrivacyReady(ready);
   setOrganisation(v=>orgs.includes(v)?v:orgs[0]);
  }catch(e){if(current())setError(e instanceof Error?e.message:'Employer account unavailable.');}
  finally{if(current())setLoading(false);}
 },[user,tenant,verifiedRole,view]);
 useEffect(()=>{const requests=generation;void load();return()=>{requests.current++;detailGeneration.current++;};},[load,refresh]);
 const counts=useMemo(()=>new Map(opps.map(o=>[o.id,applications.filter(x=>x.opportunity_id===o.id).length])),[opps,applications]);
 const visible=opps.filter(o=>{
   if(view==='candidates')return privacyReady && !!counts.get(o.id);
   return true;
 });
 async function readCandidate(app:Application){
  const token=++detailGeneration.current;
  setDetail(null);setDetailError('');setDetailBusy(true);
  try{
   if(!privacyReady||!verifiedRole||!tenant||!user||loading||error||app.opportunity_id!==selectedJob||!applications.some(a=>a.id===app.id&&a.opportunity_id===app.opportunity_id&&a.tenant_id===tenant)||!opps.some(o=>o.id===app.opportunity_id&&members.some(m=>m.organisation_id===o.organisation_id)))throw Error();
   const ready=await employerPrivacyReady(tenant,user.id,'employer_partner');
   if(token!==detailGeneration.current)return;
   if(!ready){setPrivacyReady(false);setApplications([]);throw Error();}
   const r=await db.from('unipathway_employer_applications').select('id,tenant_id,opportunity_id,status,applicant_consent_at,statement')
     .eq('tenant_id',tenant).eq('id',app.id).eq('opportunity_id',app.opportunity_id).maybeSingle();
   if(token!==detailGeneration.current)return;
   const a=r.data;
   if(r.error||!a||a.id!==app.id||a.tenant_id!==tenant||a.opportunity_id!==app.opportunity_id||a.status==='withdrawn'||typeof a.applicant_consent_at!=='string'||!Number.isFinite(Date.parse(a.applicant_consent_at))||(a.statement!==null&&typeof a.statement!=='string'))throw Error();
   setDetail(a as CandidateDetail);
  }catch{if(token===detailGeneration.current)setDetailError('Applicant consent or access could not be verified. Refresh the records before trying again.');}
  finally{if(token===detailGeneration.current)setDetailBusy(false);}
 }
 function selectJob(id:string){detailGeneration.current++;setSelectedJob(id);setDetail(null);setDetailBusy(false);setDetailError('');}
 async function submit(){
  if(!verifiedRole||!tenant||!user||!members.some(member=>member.organisation_id===organisation)||title.trim().length<5||summary.trim().length<25){
   setError('Choose a verified employer and enter a specific role title and description (at least 25 characters).');return;
  }
  setBusy(true);setError('');setNotice('');
  try{
   const result=await db.from('unipathway_employer_opportunities').insert({
    tenant_id:tenant,organisation_id:organisation,title:title.trim(),
    city:city.trim()||null,role_description:summary.trim(),safety_requirements:safety.trim()||null,
    stipend_details:stipend.trim()||null,opportunity_type:kind,country:'Pakistan',
    status:'draft',created_by:user.id,
   });
   if(result.error)throw result.error;
   setNotice('Draft submitted. Only centre leadership may approve and publish a verified vacancy.');
   setTitle('');setSummary('');setCity('');setStipend('');setSafety('');setRefresh(n=>n+1);
  }catch(e){setError(e instanceof Error?e.message:'Draft could not be created.');}
  finally{setBusy(false);}
 }
 return <DashboardLayout title="Employer Partner Workspace" subtitle="Verified organisations, draft opportunities and consent-limited recruitment">
  <div className="space-y-6">
   <div className="rounded-xl border bg-card p-5"><ShieldCheck className="size-6 text-success"/><h2 className="mt-3 text-xl font-bold">Employer identity and student privacy</h2><p className="mt-2 text-sm text-muted-foreground">An employer account must be attached to a verified organisation by authorised UniPathway staff. General student admissions data is not an employer candidate list. Only actual applications submitted with student consent to a verified opportunity may be considered.</p>{loading&&<p className="mt-3 text-sm" role="status">Verifying organisation permissions…</p>}{error&&<p className="mt-3 text-sm text-destructive" role="alert">{error}</p>}{notice&&<p className="mt-3 text-sm text-success" role="status">{notice}</p>}<Button variant="outline" className="mt-4" disabled={busy} onClick={()=>setRefresh(v=>v+1)}>Refresh verification</Button></div>
   {!loading&&!error&&!members.length&&<div className="rounded-xl border bg-secondary/40 p-6"><Building2 className="size-7 text-success"/><h2 className="mt-2 text-lg font-bold">Organisation approval pending</h2><p className="mt-2 text-sm text-muted-foreground">No verified employer membership is connected to this account yet. Centre staff must check the organisation, representative, agreed role and training commitments before access is granted. Student information remains hidden.</p></div>}
   {!loading&&!error&&members.length>0&&<>
     <section className="grid gap-3 md:grid-cols-3">{[{label:'Verified organisations',value:members.length},{label:'Draft or review roles',value:opps.filter(o=>o.status==='draft'||o.status==='review').length},{label:'Published roles',value:opps.filter(o=>o.status==='published').length}].map(x=><article key={x.label} className="rounded-xl border p-5"><p className="text-sm text-muted-foreground">{x.label}</p><p className="mt-2 text-2xl font-bold">{x.value}</p></article>)}</section>
     {view!=='candidates'&&<section className="rounded-xl border bg-card p-5"><h2 className="text-xl font-bold">Submit an opportunity for centre review</h2><p className="mt-2 text-sm text-muted-foreground">Employers can prepare an internship, supervised work experience or job draft. It will not appear to students before centre verification.</p><div className="mt-4 grid gap-4 md:grid-cols-2">
       <label className="block text-sm font-semibold">Organisation<select className="mt-1 block min-h-11 w-full rounded-md border bg-background px-3" value={organisation} onChange={e=>setOrganisation(e.target.value)}>{members.map(m=><option key={m.organisation_id} value={m.organisation_id}>{m.unipathway_employer_organisations?.name}</option>)}</select></label>
       <label className="block text-sm font-semibold">Type<select className="mt-1 block min-h-11 w-full rounded-md border bg-background px-3" value={kind} onChange={e=>setKind(e.target.value)}> {view!=='jobs'&&<><option value="internship">Internship</option><option value="workplace_learning">Workplace learning</option></>}{view!=='internships'&&<option value="job">Job</option>}</select></label>
       <label className="block text-sm font-semibold">Role title<Input className="mt-1" value={title} onChange={e=>setTitle(e.target.value)}/></label>
       <label className="block text-sm font-semibold">City / region<Input className="mt-1" value={city} onChange={e=>setCity(e.target.value)}/></label>
       <label className="block text-sm font-semibold md:col-span-2">Work duties, educational outcomes and supervision<Textarea className="mt-1" value={summary} onChange={e=>setSummary(e.target.value)}/></label>
       <label className="block text-sm font-semibold">Safety and eligibility requirements<Textarea className="mt-1" value={safety} onChange={e=>setSafety(e.target.value)}/></label>
       <label className="block text-sm font-semibold">Salary/stipend arrangement (confirm in writing)<Textarea className="mt-1" value={stipend} onChange={e=>setStipend(e.target.value)}/></label>
     </div><Button className="mt-4" disabled={busy} onClick={()=>void submit()}>{busy?'Submitting…':'Save draft for approval'}</Button></section>}
     <section className="rounded-xl border bg-card p-5"><h2 className="text-xl font-bold">{{all:"Your organisation's opportunities",jobs:'Job posts',internships:'Internships and work experience',candidates:'Roles with consenting applicants'}[view]}</h2>{view==='candidates'&&!privacyReady?<p role="status">Applicant records withheld until the protected recruitment service is verified.</p>:!visible.length?<p className="mt-2 text-sm text-muted-foreground">{view==='candidates'?'No consenting applicants are visible.':'No opportunities match this view.'}</p>:<div className="mt-4 grid gap-3 lg:grid-cols-2">{visible.map(o=><article key={o.id} className="rounded-lg border p-4"><BriefcaseBusiness className="size-5 text-success"/><h3 className="mt-2 font-bold">{o.title}</h3><p className="mt-1 text-sm text-muted-foreground">{o.city||'Pakistan'} · {o.opportunity_type.replace(/_/g,' ')} · {o.status}</p><p className="mt-2 text-xs text-muted-foreground">{privacyReady?`Consenting applicant records: ${counts.get(o.id)||0}. Applications are read-only here; employment decisions require the centre's controlled workflow.`:'Applicant records withheld until the protected recruitment service is verified.'}</p><Button className="mt-3 min-h-11" variant="outline" disabled={!privacyReady||!counts.get(o.id)} onClick={()=>selectJob(selectedJob===o.id?'':o.id)} aria-expanded={selectedJob===o.id}>Review applicants</Button></article>)}</div>}</section>
     {privacyReady&&selectedJob&&<section className="rounded-xl border bg-card p-4 sm:p-5" aria-label="Consented applicants"><h2 className="text-xl font-bold">Applicants for {opps.find(o=>o.id===selectedJob)?.title}</h2><p className="mt-2 text-sm text-muted-foreground">Select one application to review its explicitly consented statement. No unrelated education, health or financial information is requested.</p><div className="mt-3 divide-y">{applications.filter(a=>a.opportunity_id===selectedJob).map(a=><div key={a.id} className="flex flex-wrap items-center justify-between gap-3 py-3"><div><p className="text-sm font-medium">Application {a.id.slice(0,12)}</p><p className="text-xs capitalize text-muted-foreground">{a.status.replace(/_/g,' ')}</p></div><Button variant="outline" disabled={detailBusy} onClick={()=>void readCandidate(a)}>Read application {a.id.slice(0,12)}</Button></div>)}</div>{detailBusy&&<p role="status">Verifying selected application…</p>}{detailError&&<p role="alert" className="text-sm text-destructive">{detailError}</p>}{detail&&<article className="mt-3 rounded-lg border bg-secondary/30 p-4"><h3 className="font-semibold">Consented statement</h3><p className="mt-2 whitespace-pre-wrap break-words text-sm">{detail.statement||'No statement provided.'}</p><Button variant="outline" className="mt-3" onClick={()=>{detailGeneration.current++;setDetail(null);}}>Close statement</Button></article>}</section>}
   </>}
  </div>
 </DashboardLayout>;
}
