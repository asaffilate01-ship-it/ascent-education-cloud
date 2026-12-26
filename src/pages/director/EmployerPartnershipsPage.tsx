import PlacementBrief from '@/components/learning/PlacementBrief';
import ReviewTasks from '@/components/learning/ReviewTasks';
import EmployerLearning from "@/pages/employer/EmployerLearning";
import {useCallback,useEffect,useRef,useState} from 'react';
import type {SupabaseClient} from '@supabase/supabase-js';
import {canUseActiveRole} from '@/lib/roleMembership';
import {workflowRows} from '@/lib/workflowRows';
import {matchesLocalSearch} from '@/lib/localSearch';
import {Building2,BriefcaseBusiness,ShieldCheck} from 'lucide-react';
import DashboardLayout from '@/components/layout/DashboardLayout';
import {useAuth} from '@/contexts/AuthContext';
import {db} from '@/lib/db';
import {employerPrivacyReady} from '@/lib/employerPrivacyRelease';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {Textarea} from '@/components/ui/textarea';

type Organisation={id:string;tenant_id:string;name:string;sector:string;city:string|null;status:string;verification_reference:string|null};
type Membership={id:string;tenant_id:string;organisation_id:string;user_id:string;status:string;role:string};
type Opportunity={id:string;tenant_id:string;organisation_id:string;title:string;status:string;opportunity_type:string;role_description:string;employer_display_name:string};
type Application={id:string;tenant_id:string;opportunity_id:string;status:string};
const applicationTransitions:Record<string,readonly string[]>={submitted:['screening','declined','withdrawn'],screening:['shortlisted','declined','withdrawn'],shortlisted:['accepted','declined','withdrawn'],accepted:['withdrawn'],declined:['withdrawn'],withdrawn:[]};
export default function EmployerPartnershipsPage(){
 const {user}=useAuth();
 return <EmployerScope key={JSON.stringify([user?.id,user?.tenantId,user?.role,user?.roles])}/>;
}
function EmployerScope(){
 const {user}=useAuth();
 const canView=!!user&&canUseActiveRole(user,['superadmin','centre_director','admissions_admin']);
 const canManage=!!user&&canUseActiveRole(user,['superadmin','centre_director']);
 const superadmin=!!user&&canUseActiveRole(user,['superadmin']);
 const [tenantChoice,setTenantChoice]=useState(''),[tenants,setTenants]=useState<{id:string;name:string}[]>([]);
 const [centreError,setCentreError]=useState(''),[centreLoading,setCentreLoading]=useState(superadmin),[centreRefresh,setCentreRefresh]=useState(0);
 useEffect(()=>{
  if(!superadmin)return;
  let active=true;setCentreLoading(true);setCentreError('');setTenants([]);
  void (async()=>{
   try{
    const rows:{id:string;name:string}[]=[];
    for(let offset=0;active;offset+=250){
     const result=await db.from('tenants').select('id,name').order('name').order('id').range(offset,offset+249);
     if(!active)return;
     if(result.error||!Array.isArray(result.data))throw Error('Centre source unavailable');
     rows.push(...result.data);if(result.data.length<250)break;
     if(rows.length>=10000)throw Error('Centre list exceeds verified limit');
    }
    if(!active)return;
    if(rows.some(r=>typeof r.id!=='string'||!r.id||typeof r.name!=='string')||new Set(rows.map(r=>r.id)).size!==rows.length)throw Error('Invalid centre list');
    setTenants(rows);setTenantChoice(old=>rows.some(r=>r.id===old)?old:rows.some(r=>r.id===user?.tenantId)?user!.tenantId!:rows[0]?.id||'');
   }catch{if(active)setCentreError('Centre choices could not be verified. No employer records were requested.');}
   finally{if(active)setCentreLoading(false);}
  })();
  return()=>{active=false;};
 },[superadmin,user?.tenantId,centreRefresh]);
 const tenant=superadmin?(tenants.some(t=>t.id===tenantChoice)?tenantChoice:undefined):user?.tenantId;
 return <DashboardLayout title="Pakistan Employer Partnerships" subtitle="Verify businesses, recruitment contacts, safe placements and consenting applications">
  {!canView?<p role="alert">An active, verified employer partnership staff role is required.</p>:<>
   {superadmin&&<section className="mb-5 rounded-xl border bg-card p-4"><label htmlFor="employer-centre" className="block text-sm font-semibold">Centre</label>{centreLoading?<p role="status">Verifying centre choices…</p>:centreError?<div role="alert"><p>{centreError}</p><Button variant="outline" onClick={()=>setCentreRefresh(v=>v+1)}>Retry centre choices</Button></div>:<select id="employer-centre" className="mt-2 min-h-11 w-full max-w-md rounded-md border bg-background px-3" value={tenantChoice} onChange={e=>setTenantChoice(e.target.value)}><option value="" disabled>Choose a verified centre</option>{tenants.map(t=><option key={t.id} value={t.id}>{t.name}</option>)}</select>}</section>}
   {tenant&&(!superadmin||!centreLoading&&!centreError)?<EmployerRegister key={tenant} tenant={tenant} canManage={canManage}/>:!centreLoading&&!centreError&&<p role="alert">Choose a verified centre assignment before opening employer records.</p>}
  </>}
 </DashboardLayout>;
}
function EmployerRegister({tenant,canManage}:{tenant:string;canManage:boolean}){
 const {user}=useAuth();
 const generation=useRef(0),active=useRef(true),writeLock=useRef(false);
 const [actionError,setActionError]=useState(''),[requiresRefresh,setRequiresRefresh]=useState(false);
 const [search,setSearch]=useState(''),[statusFilter,setStatusFilter]=useState('all');
 const [orgs,setOrgs]=useState<Organisation[]>([]),[members,setMembers]=useState<Membership[]>([]),[jobs,setJobs]=useState<Opportunity[]>([]),[apps,setApps]=useState<Application[]>([]);
 const [loading,setLoading]=useState(true),[error,setError]=useState(''),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false),[refresh,setRefresh]=useState(0);
 const [name,setName]=useState(''),[sector,setSector]=useState('Technology'),[city,setCity]=useState('');
 const [memberOrg,setMemberOrg]=useState(''),[memberUser,setMemberUser]=useState(''),[memberRole,setMemberRole]=useState('recruiter'),[memberProof,setMemberProof]=useState('');
 const [selectedOrg,setSelectedOrg]=useState(''),[jobTitle,setJobTitle]=useState(''),[jobDescription,setJobDescription]=useState(''),[jobType,setJobType]=useState('internship');
 const [evidence,setEvidence]=useState<Record<string,string>>({});
 const [privacyReady,setPrivacyReady]=useState(false);
 const [applicationSearch,setApplicationSearch]=useState(''),[applicationFilter,setApplicationFilter]=useState('all'),[applicationPage,setApplicationPage]=useState(0),[decision,setDecision]=useState<{id:string;from:string;to:string}|null>(null);
 useEffect(()=>{active.current=true;return()=>{active.current=false;generation.current++;};},[]);
 const load=useCallback(async()=>{
  const request=++generation.current,current=()=>active.current&&request===generation.current;
  setLoading(true);setError('');setOrgs([]);setMembers([]);setJobs([]);setApps([]);setDecision(null);setPrivacyReady(false);
  try{
   const read=(table:string,columns:string,order='created_at')=>workflowRows(db as unknown as SupabaseClient,table,tenant,current,columns,order);
   const empty=Promise.resolve({data:[],error:null});
   // Admissions has opportunity/application read policies, not the private
   // organisation and representative directory. Do not turn inaccessible
   // records into misleading zero totals or request unused applicant details.
   const ready=canManage&&user?.id&&(user.role==='centre_director'||user.role==='superadmin')?await employerPrivacyReady(tenant,user.id,user.role):false;
   if(!current())return;
   const results=await Promise.all([
    canManage?read('unipathway_employer_organisations','id,tenant_id,name,sector,city,status,verification_reference','name'):empty,
    canManage?read('unipathway_employer_memberships','id,tenant_id,organisation_id,user_id,status,role'):empty,
    read('unipathway_employer_opportunities','id,tenant_id,organisation_id,title,status,opportunity_type,role_description,employer_display_name'),
    read('unipathway_employer_applications','id,tenant_id,opportunity_id,status'),
   ]);
   if(!current())return;
   if(results.some(x=>x.error))throw Error('Employer records could not be loaded completely. Retry or check your centre access.');
   const checked=results.map(r=>{
    const rows=r.data;
    if(!Array.isArray(rows)||rows.some(x=>!x||typeof x.id!=='string'||!x.id||x.tenant_id!==tenant)||new Set(rows.map(x=>x.id)).size!==rows.length)throw Error('Employer records failed centre or uniqueness verification.');
    return rows;
   });
   const [organisations,memberships,opportunities,applications]=checked as unknown as [Organisation[],Membership[],Opportunity[],Application[]];
   if(organisations.some(x=>typeof x.name!=='string'||typeof x.sector!=='string'||typeof x.status!=='string')||opportunities.some(x=>typeof x.title!=='string'||typeof x.status!=='string'))throw Error('Employer records could not be verified.');
   setOrgs(organisations);setMembers(memberships);setJobs(opportunities);setApps(applications);setPrivacyReady(ready);
   setMemberOrg(v=>organisations.some(x=>x.id===v&&x.status==='verified')?v:organisations.find(x=>x.status==='verified')?.id||'');
   setSelectedOrg(v=>organisations.some(x=>x.id===v)?v:organisations[0]?.id||'');
   setRequiresRefresh(false);
  }catch(e){if(current())setError(e instanceof Error?e.message:'Employer data unavailable.');}
  finally{if(current())setLoading(false);}
 },[tenant,canManage,user?.id,user?.role]);
 useEffect(()=>{void load();return()=>{generation.current++;};},[load,refresh]);
 async function execute(fn:()=>Promise<void>){
  if(!canManage||writeLock.current||loading||error||requiresRefresh)return;
  writeLock.current=true;setActionError('');setNotice('');setBusy(true);
  try{await fn();if(active.current){setNotice('Saved with a confirmed centre-scoped receipt.');await load();}}
  catch{if(active.current){setActionError('The update could not be confirmed. Refresh the register and check the record before retrying.');setRequiresRefresh(true);}}
  finally{writeLock.current=false;if(active.current)setBusy(false);}
 }
 function receipt(result:{data?:unknown;error?:unknown},expectedStatus:string,expectedId?:string){
  if(result.error||!result.data||typeof result.data!=='object')throw Error('Missing write receipt');
  const row=result.data as Record<string,unknown>;
  if(typeof row.id!=='string'||!row.id||row.tenant_id!==tenant||row.status!==expectedStatus||(expectedId&&row.id!==expectedId))throw Error('Write receipt failed verification');
 }
 async function createOrganisation(){
  if(!canManage||name.trim().length<3||name.trim().length>180||!sector.trim()||sector.trim().length>120||city.trim().length>120)return setActionError('Enter an organisation name and sector within the field limits.');
  if(orgs.some(o=>o.name.trim().toLowerCase()===name.trim().toLowerCase()))return setActionError('An employer with that name is already in the current register. Review it before adding another.');
  await execute(async()=>{
   const r=await db.from('unipathway_employer_organisations').insert({tenant_id:tenant,name:name.trim(),sector:sector.trim(),city:city.trim()||null,status:'prospect'}).select('id,tenant_id,status').single();
   receipt(r,'prospect');if(active.current)setName('');
  });
 }
 async function verifyOrganisation(o:Organisation){
  if(!canManage||!user||!orgs.some(row=>row.id===o.id&&row.status===o.status)||!['prospect','review'].includes(o.status))return;
  const proof=(evidence[o.id]||'').trim();
  if(!proof)return setActionError('Enter the official organisation verification reference before approval.');
  await execute(async()=>{
   const r=await db.from('unipathway_employer_organisations').update({status:'verified',verification_reference:proof,verified_by:user.id,verified_at:new Date().toISOString()}).eq('id',o.id).eq('tenant_id',tenant).eq('status',o.status).select('id,tenant_id,status').single();
   receipt(r,'verified',o.id);
  });
 }
 async function addMember(){
  if(!canManage||!user||!orgs.some(o=>o.id===memberOrg&&o.status==='verified')||!memberUser||!memberProof.trim())return setActionError('Choose the verified employer, staff-verified user ID and approval evidence.');
  if(!/^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/.test(memberUser))return setActionError('Enter a valid user UUID from the verified account register.');
  await execute(async()=>{
   const r=await db.from('unipathway_employer_memberships').insert({tenant_id:tenant,organisation_id:memberOrg,user_id:memberUser,role:memberRole,status:'verified',verification_reference:memberProof.trim(),verified_by:user.id,verified_at:new Date().toISOString()}).select('id,tenant_id,status').single();
   receipt(r,'verified');if(active.current){setMemberUser('');setMemberProof('');}
  });
 }
 async function createOpportunity(){
  if(!canManage||!orgs.some(o=>o.id===selectedOrg)||jobTitle.trim().length<5||jobDescription.trim().length<25)return setActionError('Choose an employer, role title and meaningful training/job description.');
  await execute(async()=>{
   const r=await db.from('unipathway_employer_opportunities').insert({tenant_id:tenant,organisation_id:selectedOrg,title:jobTitle.trim(),opportunity_type:jobType,role_description:jobDescription.trim(),country:'Pakistan',status:'draft',created_by:user?.id}).select('id,tenant_id,status').single();
   receipt(r,'draft');if(active.current){setJobTitle('');setJobDescription('');}
  });
 }
 async function publish(job:Opportunity){
  if(!canManage||!user||!jobs.some(j=>j.id===job.id&&j.status===job.status)||!['draft','review'].includes(job.status))return;
  if(!orgs.some(o=>o.id===job.organisation_id&&o.status==='verified'))return setActionError('Verify the employer before approving its vacancy.');
  const proof=(evidence[job.id]||'').trim();if(!proof)return setActionError('Document the employer agreement, supervision and recruitment approval before publication.');
  await execute(async()=>{
   const r=await db.from('unipathway_employer_opportunities').update({status:'published',verification_reference:proof,approved_by:user.id,approved_at:new Date().toISOString()}).eq('id',job.id).eq('tenant_id',tenant).eq('status',job.status).select('id,tenant_id,status').single();
   receipt(r,'published',job.id);
  });
 }
 async function recordApplicationDecision(){
  if(!privacyReady||!decision||!canManage||!user||(user.role!=='centre_director'&&user.role!=='superadmin'))return;
  const row=apps.find(a=>a.id===decision.id&&a.tenant_id===tenant&&a.status===decision.from);
  if(!row||!applicationTransitions[row.status]?.includes(decision.to))return setActionError('Refresh the application record before recording a decision.');
  await execute(async()=>{
   if(!await employerPrivacyReady(tenant,user.id,user.role as 'centre_director'|'superadmin')){if(active.current){setPrivacyReady(false);setDecision(null);}throw Error('Protected recruitment release unavailable');}
   if(!active.current)throw Error('Workspace closed');
   const r=await db.from('unipathway_employer_applications').update({status:decision.to}).eq('id',row.id).eq('tenant_id',tenant).eq('opportunity_id',row.opportunity_id).eq('status',row.status).select('id,tenant_id,status').single();
   receipt(r,decision.to,row.id);
   if(active.current)setDecision(null);
  });
 }
 const filteredApps=apps.filter(a=>(applicationFilter==='all'||a.status===applicationFilter)&&matchesLocalSearch([a.id,jobs.find(j=>j.id===a.opportunity_id)?.title||'',a.status].join(' '),applicationSearch));
 const applicationPages=Math.max(1,Math.ceil(filteredApps.length/15)),safeApplicationPage=Math.min(applicationPage,applicationPages-1);
 const count=(id:string)=>apps.filter(a=>a.opportunity_id===id).length;
 const filteredOrgs=orgs.filter(o=>(statusFilter==='all'||o.status===statusFilter)&&matchesLocalSearch([o.name,o.sector,o.city||'',o.status].join(' '),search));
 const writesDisabled=busy||requiresRefresh;
 return <div className="min-w-0 space-y-6">
   <section className="min-w-0 rounded-xl border bg-card p-5 [overflow-wrap:anywhere]"><ShieldCheck className="size-7 text-success"/><h2 className="mt-3 text-xl font-bold">Verified employer access only</h2>{!canManage&&<p className="mt-2 text-sm font-medium">Admissions view: opportunity and application summaries only. The employer verification and representative register requires centre leadership.</p>}<p className="mt-2 text-sm text-muted-foreground">Organisations, representatives and vacancy approvals are independently recorded. The employer portal cannot browse ordinary student admissions records. Only applications explicitly submitted for a published opportunity are available to its verified organisation members.</p>{loading&&<p role="status" className="mt-3">Loading employer records…</p>}{error&&<p role="alert" className="mt-3 text-sm text-destructive">{error}</p>}{notice&&<p role="status" className="mt-3 text-sm text-success">{notice}</p>}{actionError&&<p role="alert" className="mt-3 text-sm text-destructive">{actionError}</p>}<Button className="mt-4" variant="outline" disabled={busy} onClick={()=>{setActionError('');setNotice('');setRefresh(n=>n+1);}}>Refresh</Button></section>
   {!loading&&!error&&<>
     <section className="grid gap-3 md:grid-cols-4">{[...(canManage?[{label:'Employer organisations',n:orgs.length},{label:'Verified organisations',n:orgs.filter(o=>o.status==='verified').length}]:[]),{label:'Published opportunities',n:jobs.filter(j=>j.status==='published').length},{label:'Recorded applications',n:apps.length}].map(s=><article key={s.label} className="rounded-xl border p-5"><p className="text-sm text-muted-foreground">{s.label}</p><p className="mt-2 text-2xl font-bold">{s.n}</p></article>)}</section>
     {canManage&&<section className="grid gap-4 lg:grid-cols-2"><div className="min-w-0 rounded-xl border bg-card p-5 [overflow-wrap:anywhere]"><h2 className="text-lg font-bold">Register employer for KYB review</h2><div className="mt-3 space-y-3"><label className="block text-sm">Organisation name<Input className="mt-1" maxLength={180} value={name} onChange={e=>setName(e.target.value)}/></label><label className="block text-sm">Sector<Input className="mt-1" maxLength={120} value={sector} onChange={e=>setSector(e.target.value)}/></label><label className="block text-sm">City<Input className="mt-1" maxLength={120} value={city} onChange={e=>setCity(e.target.value)}/></label></div><Button className="mt-4" disabled={writesDisabled} onClick={()=>void createOrganisation()}>Save unverified employer</Button></div>
       <div className="min-w-0 rounded-xl border bg-card p-5 [overflow-wrap:anywhere]"><h2 className="text-lg font-bold">Verify employer user membership</h2><p className="mt-1 text-xs text-muted-foreground">Approve only after verifying identity, employer authority and assigned employer_partner role. Do not copy user IDs from public enquiries.</p><div className="mt-3 space-y-3"><label className="block text-sm">Organisation<select className="mt-1 min-h-11 w-full rounded-md border bg-background px-3" value={memberOrg} onChange={e=>setMemberOrg(e.target.value)}>{!orgs.some(o=>o.status==='verified')&&<option value="">No verified employers</option>}{orgs.filter(o=>o.status==='verified').map(o=><option value={o.id} key={o.id}>{o.name} ({o.status})</option>)}</select></label><label className="block text-sm">Verified account UUID<Input className="mt-1" value={memberUser} onChange={e=>setMemberUser(e.target.value)}/></label><label className="block text-sm">Representative role<select className="mt-1 min-h-11 w-full rounded-md border bg-background px-3" value={memberRole} onChange={e=>setMemberRole(e.target.value)}><option>recruiter</option><option>owner</option><option>mentor</option></select></label><label className="block text-sm">Evidence reference<Input className="mt-1" value={memberProof} onChange={e=>setMemberProof(e.target.value)}/></label></div><Button className="mt-4" disabled={writesDisabled||!memberOrg} onClick={()=>void addMember()}>Verify employer member</Button></div>
     </section>}
     {canManage&&<section aria-label="Employer register"><div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-xl font-bold">Employer register</h2><span className="text-sm text-muted-foreground">{filteredOrgs.length} of {orgs.length} organisations</span></div><div className="mt-3 grid min-w-0 gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(10rem,0.4fr)]"><label htmlFor="employer-search" className="text-sm">Find employers<Input id="employer-search" className="mt-1 min-h-11" type="search" maxLength={120} value={search} onChange={e=>setSearch(e.target.value)} placeholder="Name, sector or city"/></label><div className="min-w-0"><label htmlFor="employer-status" className="block text-sm">Verification status</label><select id="employer-status" className="mt-1 min-h-11 w-full rounded-md border bg-background px-3" value={statusFilter} onChange={e=>setStatusFilter(e.target.value)}>{['all','prospect','review','verified','suspended'].map(s=><option key={s} value={s}>{s==='all'?'All statuses':s}</option>)}</select></div></div><div className="mt-4 grid min-w-0 gap-3 md:grid-cols-2">{filteredOrgs.map(o=><article key={o.id} className="min-w-0 rounded-xl border bg-card p-5 [overflow-wrap:anywhere]"><Building2 className="size-6 text-success"/><h3 className="mt-2 font-bold">{o.name}</h3><p className="mt-1 text-sm text-muted-foreground">{o.sector} · {o.city||'Pakistan'} · {o.status}</p><p className="mt-1 text-xs text-muted-foreground">{members.filter(m=>m.organisation_id===o.id&&m.status==='verified').length} verified members</p>{canManage&&['prospect','review'].includes(o.status)&&<div className="mt-3"><label className="block text-sm">KYB evidence reference<Input className="mt-1" value={evidence[o.id]||''} onChange={e=>setEvidence(v=>({...v,[o.id]:e.target.value}))}/></label><Button className="mt-2" size="sm" disabled={writesDisabled} onClick={()=>void verifyOrganisation(o)}>Verify organisation</Button></div>}</article>)}</div>{!filteredOrgs.length&&<p className="mt-2 text-sm text-muted-foreground">{orgs.length?'No employers match these filters.':'No employers have been submitted for vetting.'}</p>}</section>}
     {user?.role==="centre_director"&&canManage&&privacyReady&&!writesDisabled&&user.tenantId===tenant&&<ReviewTasks key={tenant} organisations={orgs}/>}
     {user?.role==="centre_director"&&canManage&&privacyReady&&!writesDisabled&&<EmployerLearning tenant={tenant} actor={user.id} employers={orgs}/>}
     {canManage&&<section className="min-w-0 rounded-xl border bg-card p-5 [overflow-wrap:anywhere]"><h2 className="text-lg font-bold">Create a vacancy draft</h2>
     {jobType!=='job'&&<PlacementBrief key={selectedOrg+jobType} disabled={writesDisabled||!selectedOrg} append={brief=>setJobDescription(text=>[text.trim(),brief].filter(Boolean).join('\n'))}/>}<div className="mt-3 grid gap-3 md:grid-cols-2"><div className="min-w-0"><label htmlFor="vacancy-employer" className="block text-sm">Employer</label><select id="vacancy-employer" className="mt-1 min-h-11 w-full rounded-md border bg-background px-3" value={selectedOrg} onChange={e=>setSelectedOrg(e.target.value)}>{!orgs.length&&<option value="">No employer records</option>}{orgs.map(o=><option key={o.id} value={o.id}>{o.name}</option>)}</select></div><label className="block text-sm">Type<select className="mt-1 min-h-11 w-full rounded-md border bg-background px-3" value={jobType} onChange={e=>setJobType(e.target.value)}><option value="internship">Internship</option><option value="workplace_learning">Workplace learning</option><option value="job">Job</option></select></label><label className="block text-sm">Role title<Input className="mt-1" value={jobTitle} onChange={e=>setJobTitle(e.target.value)}/></label><label className="block text-sm md:col-span-2">Training tasks, location, supervision and duties<Textarea className="mt-1" value={jobDescription} onChange={e=>setJobDescription(e.target.value)}/></label></div><Button className="mt-3" disabled={writesDisabled||!selectedOrg} onClick={()=>void createOpportunity()}>Save draft role</Button></section>}
     <section><h2 className="text-xl font-bold">Roles awaiting or holding approval</h2><div className="mt-4 grid gap-3 md:grid-cols-2">{jobs.map(j=><article className="min-w-0 rounded-xl border bg-card p-5 [overflow-wrap:anywhere]" key={j.id}><BriefcaseBusiness className="size-6 text-success"/><h3 className="mt-2 font-bold">{j.title}</h3><p className="mt-1 text-sm text-muted-foreground">{j.employer_display_name||'Employer'} · {j.opportunity_type} · {j.status}</p><p className="mt-2 text-xs text-muted-foreground">{count(j.id)} recorded applications. These are not general admissions records.</p>{canManage&&['draft','review'].includes(j.status)&&<div className="mt-4"><label className="block text-sm">Employer agreement and placement approval reference<Input className="mt-1" value={evidence[j.id]||''} onChange={e=>setEvidence(v=>({...v,[j.id]:e.target.value}))}/></label><Button size="sm" className="mt-2" disabled={writesDisabled||!orgs.some(o=>o.id===j.organisation_id&&o.status==='verified')} onClick={()=>void publish(j)}>Approve verified vacancy</Button></div>}</article>)}</div>{!jobs.length&&<p className="mt-2 text-sm text-muted-foreground">No opportunities are ready for review.</p>}</section>
     <section className="rounded-xl border bg-card p-4 sm:p-5" aria-labelledby="application-review-heading">
      <h2 id="application-review-heading" className="text-xl font-bold">Recruitment application review</h2>
      <p className="mt-2 text-sm text-muted-foreground">Review recorded application stages without exposing unrelated learner records. Only centre leadership can record a decision. An accepted application is not a confirmed employment contract or placement.</p>{canManage&&!privacyReady&&<p className="mt-2 rounded-lg border p-3 text-sm" role="status">Application decisions are paused until the protected recruitment service is verified.</p>}
      <div className="mt-4 grid gap-3 sm:grid-cols-2"><label className="block text-sm">Search application or opportunity<Input type="search" maxLength={120} className="mt-1 min-h-11" value={applicationSearch} onChange={e=>{setApplicationSearch(e.target.value);setApplicationPage(0);setDecision(null);}}/></label><label className="block text-sm">Application status<select className="mt-1 min-h-11 w-full rounded-md border bg-background px-3" value={applicationFilter} onChange={e=>{setApplicationFilter(e.target.value);setApplicationPage(0);setDecision(null);}}><option value="all">All statuses</option>{Object.keys(applicationTransitions).map(s=><option key={s} value={s}>{s}</option>)}</select></label></div>
      <p className="mt-3 text-sm text-muted-foreground" role="status">{filteredApps.length} recorded applications match.</p>
      {!filteredApps.length&&<p className="mt-3 rounded-lg border p-4 text-sm">No applications match the current selection.</p>}
      <div className="mt-3 divide-y">{filteredApps.slice(safeApplicationPage*15,safeApplicationPage*15+15).map(a=><article key={a.id} className="min-w-0 space-y-2 py-3"><h3 className="font-semibold break-words">{jobs.find(j=>j.id===a.opportunity_id)?.title||'Recorded opportunity'}</h3><p className="text-xs text-muted-foreground break-all">Application {a.id}</p><p className="text-sm capitalize">{a.status.replace(/_/g,' ')}</p>{canManage&&privacyReady&&applicationTransitions[a.status]?.length>0&&<div className="flex flex-wrap gap-2">{applicationTransitions[a.status].map(to=><Button size="sm" variant="outline" key={to} className="min-h-11" disabled={writesDisabled} onClick={()=>setDecision({id:a.id,from:a.status,to})}>{to==='screening'?'Start screening':to==='shortlisted'?'Shortlist':to==='accepted'?'Record accepted':to==='declined'?'Record declined':'Record withdrawal request'}</Button>)}</div>}{privacyReady&&decision?.id===a.id&&<div className="mt-3 rounded-lg border bg-secondary/30 p-3"><p className="text-sm">Confirm transition from {decision.from} to {decision.to}. Verify the recruitment decision with the authorised staff before continuing.</p><div className="mt-3 flex flex-wrap gap-2"><Button disabled={writesDisabled} onClick={()=>void recordApplicationDecision()}>Confirm decision</Button><Button variant="outline" disabled={busy} onClick={()=>setDecision(null)}>Cancel</Button></div></div>}</article>)}</div>
      {applicationPages>1&&<nav aria-label="Application review pages" className="mt-3 flex flex-wrap items-center gap-2"><Button variant="outline" disabled={safeApplicationPage===0} onClick={()=>{setApplicationPage(safeApplicationPage-1);setDecision(null);}}>Previous</Button><p className="text-sm">Page {safeApplicationPage+1} of {applicationPages}</p><Button variant="outline" disabled={safeApplicationPage+1>=applicationPages} onClick={()=>{setApplicationPage(safeApplicationPage+1);setDecision(null);}}>Next</Button></nav>}
     </section>
   </>}
  </div>;
}
