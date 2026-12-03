import {useCallback,useEffect,useRef,useState} from 'react';
import {useAuth} from '@/contexts/AuthContext';
import DashboardLayout from '@/components/layout/DashboardLayout';
import {Button} from '@/components/ui/button';
import {db} from '@/lib/db';
import {readRecruitmentQueue,recruitmentTransition,type RecruitmentRow,type RecruitmentStatus,type RecruitmentFilter} from '@/lib/recruitmentQueue';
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
 const [filter,setFilter]=useState<RecruitmentFilter>('new'),[offset,setOffset]=useState(0),[rows,setRows]=useState<RecruitmentRow[]|null>(null),[loading,setLoading]=useState(true),[error,setError]=useState(''),[saving,setSaving]=useState(false),[notice,setNotice]=useState('');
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
 return <DashboardLayout title="Recruitment enquiries" subtitle="Private centre HR queue · academic roles starting from January 2027">
  <section className="rounded-xl border bg-card p-4 sm:p-6 space-y-4">
   <div className="flex flex-wrap justify-between gap-3"><div className="min-w-0"><h2 className="text-lg font-semibold">Review expressions of interest</h2><p className="mt-1 text-sm text-muted-foreground">Candidate-entered information is unverified. Contact and assess candidates separately; no student application, staff account, offer or qualification approval is created here.</p></div><Button variant="outline" disabled={loading||saving} onClick={()=>void load()}>Refresh enquiries</Button></div>
   <div className="flex flex-wrap gap-2" role="group" aria-label="Recruitment status">{filters.map(s=><Button key={s} variant={s===filter?'default':'outline'} aria-pressed={s===filter} disabled={saving} onClick={()=>{if(s===filter)return;generation.current++;setRows(null);setLoading(true);setNotice('');setOffset(0);setFilter(s);}}>{s==='all'?'All enquiries':s==='new'?'New':s==='contacted'?'Contacted':'Closed'}</Button>)}</div>
   {notice&&<p role="status" className="text-sm">{notice}</p>}
   {loading&&<p role="status" className="text-sm">Checking centre recruitment records…</p>}
   {error&&<p role="alert" className="rounded-lg border border-destructive/40 p-3 text-sm">{error}</p>}
   {rows&&<><p className="text-xs text-muted-foreground">Page {offset/50+1} · {Math.min(50,rows.length)} verified records on this page</p>{rows.length===0?<p className="text-sm">No matching enquiries on this page.</p>:<div className="grid gap-3 lg:grid-cols-2">{rows.slice(0,50).map(r=><article key={r.id} className="min-w-0 rounded-xl border p-4 space-y-2 break-words"><div className="flex flex-wrap items-start justify-between gap-2"><h3 className="font-semibold">{r.candidate_name}</h3><span className="rounded-full border px-2 py-1 text-xs capitalize">{r.status}</span></div><p className="text-sm">{r.email}</p>{r.phone&&<p className="text-sm">{r.phone}</p>}<p className="text-xs text-muted-foreground">Received {pakistanClassTime(r.created_at)} PKT · Revision {r.revision}</p>{r.candidate_profile?<div className="rounded-lg border p-3 space-y-2 text-sm"><p className="font-semibold">Self-reported academic profile</p><p>{candidateLabel(r.candidate_profile.role,recruitmentRoles)} · {candidateLabel(r.candidate_profile.subject,recruitmentSubjects)}</p><p>{r.candidate_profile.location} · {candidateLabel(r.candidate_profile.mode,recruitmentModes)}</p><p>Experience: {r.candidate_profile.experience_years} years · Highest level: {candidateLabel(r.candidate_profile.maximum_level,recruitmentLevels)}</p><p className="whitespace-pre-wrap break-words">Qualifications: {r.candidate_profile.qualifications}</p><p className="whitespace-pre-wrap break-words">Availability: {r.candidate_profile.availability}</p></div>:<p className="text-xs text-muted-foreground">Earlier enquiry: structured academic profile not supplied.</p>}<details className="rounded-lg bg-secondary/40 p-3"><summary className="min-h-11 cursor-pointer text-sm font-medium">Read original enquiry</summary><p className="whitespace-pre-wrap break-words text-sm">{r.message}</p></details><div className="flex flex-wrap gap-2">{r.status==='new'&&<Button disabled={saving} variant="outline" onClick={()=>void update(r,'contacted')}>Record contact made</Button>}{r.status!=='closed'&&<Button disabled={saving} variant="outline" onClick={()=>void update(r,'closed')}>Close enquiry</Button>}</div></article>)}</div>}<nav aria-label="Recruitment pages" className="flex flex-wrap gap-2"><Button variant="outline" disabled={saving||offset===0} onClick={()=>{generation.current++;setRows(null);setLoading(true);setOffset(v=>v-50);}}>Previous</Button><Button variant="outline" disabled={saving||rows.length<51||offset>=10000} onClick={()=>{generation.current++;setRows(null);setLoading(true);setOffset(v=>v+50);}}>Next</Button></nav></>}
  </section>
 </DashboardLayout>;
}
