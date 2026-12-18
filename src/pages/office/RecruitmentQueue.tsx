import TutorInbox from './TutorInbox';
import {useCallback,useEffect,useRef,useState} from 'react';
import {Link} from 'react-router-dom';
import {useAuth} from '@/contexts/AuthContext';
import DashboardLayout from '@/components/layout/DashboardLayout';
import {Button} from '@/components/ui/button';
import {db} from '@/lib/db';
import {readRecruitmentQueue,recruitmentTransition,type RecruitmentRow,type RecruitmentStatus,type RecruitmentFilter,filterRecruitmentPage,emptyRecruitmentPageFilters,type RecruitmentPageFilters} from '@/lib/recruitmentQueue';
import {pakistanClassTime} from '@/lib/classroomExperience';
import {candidateLabel,recruitmentRoles,recruitmentSubjects,recruitmentModes,recruitmentLevels} from '../../../supabase/functions/_shared/recruitment-profile';
const allowed=['centre_director','hr_officer'];
const filters:RecruitmentFilter[]=['new','contacted','closed','all'];
export default function RecruitmentQueue(){
 const {user}=useAuth();
 if(!user?.id||!user.tenantId||!user.roles?.includes(user.role)||!allowed.includes(user.role))return <DashboardLayout title="Recruitment enquiries"><p role="alert">Verified centre director or HR officer required.</p></DashboardLayout>;
 return <Workspace key={JSON.stringify([user.id,user.tenantId,user.role,user.roles])} tenant={user.tenantId}/>;
}
function Workspace({tenant}:{tenant:string}){
 return <DashboardLayout title="Recruitment" subtitle="Review tutor applications and follow up with candidates.">
  <nav aria-label="Recruitment follow-up" className="mb-4 flex flex-wrap gap-2">
   <Button asChild variant="outline"><Link to="/communications">Email inbox</Link></Button>
   <Button asChild variant="outline"><Link to="/office/recruitment-evidence">Recruitment evidence</Link></Button>
  </nav>
  <TutorInbox tenant={tenant}/>
  {import.meta.env.VITE_UNIPATHWAY_PUBLIC_RECRUITMENT_MESSAGES_ENABLED==='true' && <LegacyEnquiries tenant={tenant}/>}
 </DashboardLayout>;
}
function LegacyEnquiries({tenant}:{tenant:string}){
 const [filter,setFilter]=useState<RecruitmentFilter>('new'),[offset,setOffset]=useState(0),[rows,setRows]=useState<RecruitmentRow[]|null>(null),[loading,setLoading]=useState(true),[error,setError]=useState(''),[saving,setSaving]=useState(false),[notice,setNotice]=useState('');
 const [profileFilters,setProfileFilters]=useState<RecruitmentPageFilters>(emptyRecruitmentPageFilters);
 const generation=useRef(0),mutation=useRef(false),active=useRef(true);
 useEffect(()=>{active.current=true;return()=>{active.current=false;generation.current++;};},[]);
 const load=useCallback(async()=>{
  const token=++generation.current;setRows(null);setError('');setLoading(true);
  try{const r=await db.rpc('list_uni_staff_recruitment',{p_status:filter,p_offset:offset});
   if(!active.current||token!==generation.current)return;
   if(r.error)throw Error();setRows(readRecruitmentQueue(r.data,tenant,filter,offset));
  }catch{if(active.current&&token===generation.current)setError('Recruitment records could not be verified. Retry or check centre permissions and database activation.');}
  finally{if(active.current&&token===generation.current)setLoading(false);}
 },[tenant,filter,offset]);
 useEffect(()=>{void load();return()=>{generation.current++;};},[load]);
 async function update(row:RecruitmentRow,next:RecruitmentStatus){
  if(mutation.current||!rows?.some(r=>r.id===row.id&&r.revision===row.revision))return;
  if(next==='closed'&&!window.confirm('Close this enquiry? This records a workflow closure, not a hiring decision.'))return;
  mutation.current=true;setSaving(true);setNotice('');setError('');
  try{const r=await db.rpc('review_uni_staff_recruitment',{p_id:row.id,p_revision:row.revision,p_status:next});if(r.error)throw Error();recruitmentTransition(row,next,r.data);
   if(active.current){setNotice(next==='contacted'?'Contact recorded. No message was sent by this system.':'Enquiry closed. No employment decision was recorded.');await load();}
  }catch{if(active.current){setRows(null);setError('The update could not be confirmed. Refresh before making another change.');}}
  finally{mutation.current=false;if(active.current)setSaving(false);}
 }
 const page=rows?.slice(0,50)??[];
 const visible=filterRecruitmentPage(page,profileFilters);
 const control='mt-1 block w-full min-h-11 rounded-md border bg-background px-2 text-base';
 const field=(key:'role'|'subject'|'mode',label:string,options:readonly {id:string;label:string}[]) => <label className="block min-w-0 text-sm font-medium">{label}<select className={control} value={profileFilters[key]} onChange={e=>setProfileFilters(v=>({...v,[key]:e.target.value}))} disabled={saving}><option value="">All</option>{options.map(o=><option key={o.id} value={o.id}>{o.label}</option>)}</select></label>;
 return <section className="rounded-xl border bg-card p-4 sm:p-6 space-y-4">
   <div className="flex flex-wrap justify-between gap-3"><div className="min-w-0"><h2 className="text-lg font-semibold">Review expressions of interest</h2><p className="mt-1 text-sm text-muted-foreground">Candidate-entered information is unverified. Contact and assess candidates separately; no student application, staff account, offer or qualification approval is created here.</p></div><div className="flex flex-wrap gap-2"><Button asChild variant="outline"><Link to="/office/recruitment-evidence">Evidence review</Link></Button><Button variant="outline" disabled={loading||saving} onClick={()=>void load()}>Refresh enquiries</Button></div></div>
   <div className="flex flex-wrap gap-2" role="group" aria-label="Recruitment status">{filters.map(s=><Button key={s} variant={s===filter?'default':'outline'} aria-pressed={s===filter} disabled={saving} onClick={()=>{if(s===filter)return;generation.current++;setRows(null);setLoading(true);setNotice('');setProfileFilters(emptyRecruitmentPageFilters);setOffset(0);setFilter(s);}}>{s==='all'?'All enquiries':s==='new'?'New':s==='contacted'?'Contacted':'Closed'}</Button>)}</div>
   {notice&&<p role="status" className="text-sm">{notice}</p>}
   {loading&&<p role="status" className="text-sm">Checking centre recruitment records…</p>}
   {error&&<p role="alert" className="rounded-lg border border-destructive/40 p-3 text-sm">{error}</p>}
   {rows&&<><p className="text-xs text-muted-foreground">Page {offset/50+1} · {page.length} centre-scoped enquiries. Candidate claims remain unverified. Filters apply to the current page only.</p><fieldset className="rounded-lg border p-3 space-y-3"><legend className="px-1 text-sm font-semibold">Find candidates on this page</legend><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3"><label className="block min-w-0 text-sm font-medium">Candidate name<input type="search" maxLength={200} autoComplete="off" className={control} value={profileFilters.search} onChange={e=>setProfileFilters(v=>({...v,search:e.target.value}))} disabled={saving}/></label>{field('role','Role',recruitmentRoles)}{field('subject','Specialism',recruitmentSubjects)}{field('mode','Delivery preference',recruitmentModes)}<label className="block min-w-0 text-sm font-medium">Profile type<select className={control} value={profileFilters.profile} onChange={e=>setProfileFilters(v=>({...v,profile:e.target.value as RecruitmentPageFilters['profile']}))} disabled={saving}><option value="all">All profiles</option><option value="structured">Structured academic profiles</option><option value="legacy">Earlier enquiries</option></select></label></div><Button variant="outline" disabled={saving} onClick={()=>setProfileFilters(emptyRecruitmentPageFilters)}>Clear filters</Button><p role="status" className="text-sm text-muted-foreground">Showing {visible.length} of {page.length} candidates</p></fieldset>{visible.length===0?<p className="text-sm">{page.length?'No matches on this page. Clear filters or try another page.':'No matching enquiries on this page.'}</p>:<div className="grid gap-3 lg:grid-cols-2">{visible.map(r=><article key={r.id} className="min-w-0 rounded-xl border p-4 space-y-2 break-words"><div className="flex flex-wrap items-start justify-between gap-2"><h3 className="font-semibold">{r.candidate_name}</h3><span className="rounded-full border px-2 py-1 text-xs capitalize">{r.status}</span></div><p className="text-sm">{r.email}</p>{r.phone&&<p className="text-sm">{r.phone}</p>}<p className="text-xs text-muted-foreground">Received {pakistanClassTime(r.created_at)} PKT · Revision {r.revision}</p>{r.candidate_profile?<div className="rounded-lg border p-3 space-y-2 text-sm"><p className="font-semibold">Self-reported academic profile</p><p>{candidateLabel(r.candidate_profile.role,recruitmentRoles)} · {candidateLabel(r.candidate_profile.subject,recruitmentSubjects)}</p><p>{r.candidate_profile.location} · {candidateLabel(r.candidate_profile.mode,recruitmentModes)}</p><p>Experience: {r.candidate_profile.experience_years} years · Highest level: {candidateLabel(r.candidate_profile.maximum_level,recruitmentLevels)}</p><p className="whitespace-pre-wrap break-words">Qualifications: {r.candidate_profile.qualifications}</p><p className="whitespace-pre-wrap break-words">Availability: {r.candidate_profile.availability}</p></div>:<p className="text-xs text-muted-foreground">Earlier enquiry: structured academic profile not supplied.</p>}<details className="rounded-lg bg-secondary/40 p-3"><summary className="min-h-11 cursor-pointer text-sm font-medium">Read original enquiry</summary><p className="whitespace-pre-wrap break-words text-sm">{r.message}</p></details><div className="flex flex-wrap gap-2">{r.status==='new'&&<Button disabled={saving} variant="outline" onClick={()=>void update(r,'contacted')}>Record contact made</Button>}{r.status!=='closed'&&<Button disabled={saving} variant="outline" onClick={()=>void update(r,'closed')}>Close enquiry</Button>}</div></article>)}</div>}<nav aria-label="Recruitment pages" className="flex flex-wrap gap-2"><Button variant="outline" disabled={saving||offset===0} onClick={()=>{generation.current++;setRows(null);setLoading(true);setOffset(v=>v-50);}}>Previous</Button><Button variant="outline" disabled={saving||rows.length<51||offset>=10000} onClick={()=>{generation.current++;setRows(null);setLoading(true);setOffset(v=>v+50);}}>Next</Button></nav></>}
  </section>;
}
