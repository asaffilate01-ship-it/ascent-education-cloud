import {useEffect,useState} from 'react';
import {Link,useLocation} from 'react-router-dom';
import DashboardLayout from '@/components/layout/DashboardLayout';
import {Button} from '@/components/ui/button';
import {useAuth} from '@/contexts/AuthContext';
import {activeRoleVerified} from '@/lib/roleMembership';
import {db} from '@/lib/db';
import {pagedRows,rowsByIds} from '@/lib/pagedRows';
import {summariseAssignedIqaWorkload,type AssignedIqaSummary} from '@/lib/qa/assignedIqaWorkload';

// Use a separate, active-role handoff rather than reusing the unallocated submissions list.
const WORKSPACES={
 iqa_officer:[
  {label:'Review my independently allocated marks',path:'/qa/assessment-approval',detail:'Revision-bound rubric decision and separate release'},
  {label:'My independently allocated appeals',path:'/qa/appeals',detail:'Evidence-based review followed by separate director sign-off'},
 ],
 programme_leader:[
  {label:'Programme and module management',path:'/programme/modules',detail:'Module and lecturer planning'},
  {label:'Independent assessment allocation',path:'/programme/assessments',detail:'Approved marker and IQA handoff'},
  {label:'Syllabus and board readiness',path:'/programme/syllabuses',detail:'Internal preparation, not external accreditation'},
 ],
 centre_director:[
  {label:'Assessment operations',path:'/director/assessment-management',detail:'Centre-scoped allocation and oversight'},
  {label:'Appeal sign-off',path:'/director/assessment-appeals',detail:'Separate approval following independent review'},
  {label:'Qualification readiness',path:'/director/syllabuses',detail:'Awarding-body preparation records'},
 ],
} as const;
const UNCONNECTED:Record<string,string>={
 sampling:'Automated sampling plans and approved evidence packs are not activated here.',
 plagiarism:'Similarity does not establish misconduct; a dedicated integrity case service is not connected here.',
 malpractice:'Formal malpractice notices, adjudication and appeals are not activated here.',
 audit:'Verified third-party audit evidence export is not connected here.',
 evidence:'External EQA evidence release requires a scoped, time-limited approval and audit.',
};
export default function QADashboard(){
 const {user}=useAuth();
 const {pathname}=useLocation();
 const verified=!!user?.id&&!!user.tenantId&&activeRoleVerified(user);
 const role=verified&&user&&user.role in WORKSPACES?user.role:null;
 if(role!=='iqa_officer'&&role!=='programme_leader'&&role!=='centre_director'){
  return <DashboardLayout title="Quality assurance" showShortcuts={false}><p role="alert">An active, centre-verified QA, Programme Leader or Director role is required. No submissions were loaded.</p></DashboardLayout>;
 }
 const section=pathname.startsWith('/qa/')?pathname.slice(4):'';
 return <DashboardLayout title={role==='iqa_officer'?'My IQA quality desk':'Academic quality oversight'} subtitle="Authorised, independently allocated workflows" showShortcuts={false}><div className="text-sm">
  {role==='iqa_officer'&&<IqaWorkload key={user!.id+':'+user!.tenantId} reviewer={user!.id} tenant={user!.tenantId!}/>}
  {section&&UNCONNECTED[section]&&<section className="mb-5 rounded-xl border bg-card p-5" role="status"><h2 className="font-semibold capitalize">{section} readiness</h2><p className="mt-2 text-sm">{UNCONNECTED[section]}</p></section>}
  <section aria-label="Authorised quality workflows" className="grid gap-4 md:grid-cols-2">
   {WORKSPACES[role].map(item=><Link key={item.path} to={item.path} className="block rounded-xl border bg-card p-5 hover:bg-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
    <h2 className="font-semibold">{item.label}</h2><p className="mt-2 text-sm text-muted-foreground">{item.detail}</p>
   </Link>)}
  </section>
  <section className="mt-5 rounded-xl border bg-primary/5 p-5">
   <h2 className="font-semibold">Current role, current centre, approved evidence only</h2>
   <p className="mt-2 text-sm text-muted-foreground">Internal coursework is not an official awarding-body result. Lecturer marking, independent assessment, IQA verification and student release are separate approvals.</p>
  </section>
  <p className="mt-5 text-sm text-muted-foreground">This dashboard does not fetch legacy centre-wide submissions, contact details, unassigned marking drafts or external awarding-body evidence. Access is always checked again for each record.</p>
 </div></DashboardLayout>;
}
function IqaWorkload({reviewer,tenant}:{reviewer:string;tenant:string}){
 const [refresh,setRefresh]=useState(0);
 const [state,setState]=useState<{loading:boolean;error:string;summary:AssignedIqaSummary|null}>({loading:true,error:'',summary:null});
 useEffect(()=>{
  let active=true;
  setState({loading:true,error:'',summary:null});
  void (async()=>{
   // A 200-row cap silently undercounts active IQA work. Read all allocated
   // attempts in stable order; any failed page invalidates the entire snapshot.
   const assigned=await pagedRows<{attempt_id:string;tenant_id:string;qa_reviewer_id:string}>(
    ()=>db.from('unipathway_assessment_allocations')
     .select('attempt_id,tenant_id,qa_reviewer_id')
     .eq('tenant_id',tenant).eq('qa_reviewer_id',reviewer),
    ()=>active,'attempt_id',
   );
   if(assigned.some(row=>row.tenant_id!==tenant||row.qa_reviewer_id!==reviewer))
    throw Error('Allocation scope mismatch');
   const ids=[...new Set(assigned.map(row=>row.attempt_id))];
   const attempts=await rowsByIds<{id:string;status:string;tenant_id:string}>(ids,chunk=>()=>db
    .from('unipathway_assessment_attempts')
    .select('id,status,tenant_id').eq('tenant_id',tenant).in('id',chunk),
    ()=>active);
   if(attempts.some(row=>row.tenant_id!==tenant))throw Error('Attempt scope mismatch');
   const summary=summariseAssignedIqaWorkload(assigned,attempts);
   if(active)setState({loading:false,error:'',summary});
  })().catch(()=>{if(active)setState({loading:false,error:'Assigned IQA work could not be verified. No partial figures are shown.',summary:null});});
  return()=>{active=false;};
 },[reviewer,tenant,refresh]);
 return <section aria-label="My assigned IQA workload" className="mb-5 rounded-xl border bg-card p-5">
  <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-lg font-semibold">My allocated IQA workload</h2><Button className="h-auto min-h-11" variant="outline" disabled={state.loading} onClick={()=>setRefresh(n=>n+1)}>Refresh</Button></div>
  <p className="mt-2 text-sm text-muted-foreground">Choose a review stage to open your allocated queue. These counts include every verified allocation for your active reviewer role and centre; no partial totals are displayed.</p>
  {state.loading&&<p role="status" className="mt-4">Verifying assigned attempts…</p>}
  {state.error&&<p role="alert" className="mt-4 text-destructive">{state.error}</p>}
  {state.summary&&<div className="mt-4 grid gap-3 [grid-template-columns:repeat(auto-fit,minmax(min(100%,13rem),1fr))]">
   <Link to="/qa/assessment-approval?stage=review" className="rounded-lg border p-4 hover:bg-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"><p className="text-sm text-muted-foreground">Awaiting IQA review</p><p className="mt-1 text-2xl font-bold">{state.summary.awaitingReview}</p><span className="mt-3 block text-sm font-semibold text-primary">Review allocated marks</span></Link>
   <Link to="/qa/assessment-approval?stage=release" className="rounded-lg border p-4 hover:bg-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"><p className="text-sm text-muted-foreground">Awaiting separate release</p><p className="mt-1 text-2xl font-bold">{state.summary.awaitingRelease}</p><span className="mt-3 block text-sm font-semibold text-primary">Review approved marks for release</span></Link>
   <article className="rounded-lg border p-4"><p className="text-sm text-muted-foreground">Other allocated attempts</p><p className="mt-1 text-2xl font-bold">{state.summary.other}</p><p className="mt-3 text-sm text-muted-foreground">Work outside the review and release stages.</p><Button asChild variant="link" className="mt-1 h-auto min-h-11 max-w-full justify-start whitespace-normal px-0 text-left"><Link to="/qa/assessment-approval?stage=all">View all allocated work</Link></Button></article>
  </div>}
 </section>;
}
