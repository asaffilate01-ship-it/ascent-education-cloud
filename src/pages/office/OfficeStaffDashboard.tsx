import CampusOperations from '@/components/security/CampusOperations';
import GuestPass from '@/components/security/GuestPass';
import {validOfficeSnapshot,type OfficeData} from '@/lib/officeWorkspaceSnapshot';
import {useCallback,useEffect,useState} from 'react';
import {Link} from 'react-router-dom';
import DashboardLayout from '@/components/layout/DashboardLayout';
import {Button} from '@/components/ui/button';
import {useAuth} from '@/contexts/AuthContext';
import {supabase} from '@/integrations/supabase/client';
import {STAFF_CAPABILITIES,staffRoleValid,UNIPATHWAY_SIGN_IN,type StaffCapability} from '@/lib/staffPermissionProfiles';
import AddStaffModal from '@/components/modals/AddStaffModal';

const enabled=import.meta.env.VITE_UNIPATHWAY_OFFICE_ACCESS_ENABLED==='true';
const inviteEnabled=import.meta.env.VITE_UNIPATHWAY_STAFF_INVITES_ENABLED==='true';
export default function OfficeStaffDashboard(){
 const {user}=useAuth();
 return <StaffWorkspace key={[user?.id,user?.tenantId,user?.role,user?.roles?.join(',')].join(':')}/>;
}
function StaffWorkspace(){
 const {user}=useAuth();
 const role=user?.role||'',tenant=user?.tenantId||'';
 const authorised=!!user?.id&&!!tenant&&staffRoleValid(role)&&user.roles?.includes(role as any);
 const [data,setData]=useState<OfficeData|null>(null),[loading,setLoading]=useState(true),[error,setError]=useState('');
 const [revision,setRevision]=useState(0),[inviteOpen,setInviteOpen]=useState(false);
 const load=useCallback(async(active:()=>boolean)=>{
  setData(null);setLoading(true);setError('');
  if(!authorised||!enabled){setLoading(false);return;}
  try{
   const result=await (supabase.rpc as any)('get_my_unipathway_office_workspace',{p_role:role});
   if(result.error||!validOfficeSnapshot(result.data,tenant,role))throw Error('The server did not confirm this centre and active staff role.');
   if(active())setData(result.data);
  }catch{if(active())setError('Your assigned role, centre and personal permissions could not be verified. Protected data is unavailable.');}
  finally{if(active())setLoading(false);}
 },[authorised,tenant,role]);
 useEffect(()=>{let active=true;void load(()=>active);return()=>{active=false;};},[load,revision]);
 const allowed=(c:StaffCapability)=>!!data?.capabilities.includes(c);
 return <DashboardLayout title={role==='hr_officer'?'Recruitment and staff':role==='secretary'?'Schedule and tasks':'Office operations'} subtitle={role==='hr_officer'?'Review candidates and manage assigned staff tasks.':'Check your tasks and centre schedule.'}>
  <div className="space-y-5">
   {authorised&&role==='hr_officer'&&<nav aria-label="Recruitment work" className="flex flex-wrap gap-2">
    <Button asChild><Link to="/office/recruitment">Review tutor applications</Link></Button>
    <Button asChild variant="outline"><Link to="/communications">Email inbox</Link></Button>
    <Button asChild variant="outline"><Link to="/office/recruitment-evidence">Review recruitment evidence</Link></Button>
   </nav>}
   {!authorised?<section role="alert" className="rounded-xl border bg-card p-5">A verified active Office Administrator, HR Officer or Secretary role and centre membership are required.</section>:
    !enabled?<section role="status" className="rounded-xl border bg-card p-6 space-y-3">
     <h2 className="text-lg font-semibold">Office access pending</h2>
     <p className="text-sm text-muted-foreground">Ask your centre director to confirm your role and centre. Your staff tools will appear here once access is enabled.</p>
     <p className="text-sm">All staff sign in at <a className="underline" href={UNIPATHWAY_SIGN_IN}>unipathway.pk/login</a>. Invited email addresses are separate from the website domain and must be changed through a verified account update.</p>
    </section>:<>
    <section className="rounded-xl border bg-card p-5 space-y-2">
     <h2 className="text-lg font-semibold">My approved workspace</h2>
     <p className="text-sm text-muted-foreground">Only capabilities returned for your verified role and centre are displayed. Managers can explicitly allow or deny a subset; confidential KYC, student grades, safeguarding, passwords, payroll details and certification decisions are not part of this dashboard.</p>
     <Button variant="outline" disabled={loading} onClick={()=>setRevision(v=>v+1)}>Recheck live permissions</Button>
    </section>
    {loading&&<p role="status">Verifying your office permissions…</p>}
    {error&&<p role="alert">{error}</p>}
    {data&&<div className="space-y-5">
     {import.meta.env.VITE_UNIPATHWAY_SITE_OPERATIONS_ENABLED==='true'&&role==='office_admin'&&<CampusOperations tenant={tenant}/>}
     {import.meta.env.VITE_UNIPATHWAY_SITE_OPERATIONS_ENABLED==='true'&&['office_admin','secretary'].includes(role)&&<GuestPass tenant={tenant}/>}
     <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" aria-label="Approved work areas">
      {STAFF_CAPABILITIES.filter(c=>allowed(c.key)).map(cap=><article key={cap.key} className="rounded-xl border bg-card p-5">
       <h2 className="font-semibold">{cap.label}</h2><p className="mt-2 text-sm text-muted-foreground">{cap.description}</p>
       {cap.key==='invite_limited_staff'&&<Button className="mt-3" disabled={!inviteEnabled||role!=='office_admin'} onClick={()=>setInviteOpen(true)}>Invite permitted office staff</Button>}
      </article>)}
      {!data.capabilities.length&&<p className="rounded-xl border p-4 text-sm">Your manager has restricted all office capabilities. Contact your Centre Director to review access.</p>}
     </section>
     {allowed('invite_limited_staff')&&!inviteEnabled&&<p role="status" className="rounded-xl border p-4 text-sm">Staff invitations are not switched on yet, so no accounts can be created from this screen.</p>}
     {allowed('view_own_tasks')&&<section className="rounded-xl border bg-card p-5 space-y-3">
      <h2 className="font-semibold">My assigned office tasks ({data.tasks.length})</h2>
      {data.tasks.map(t=><article key={t.id} className="rounded-lg border p-3">
       <p className="font-medium">{t.title}</p><p className="text-xs text-muted-foreground">{t.status} · {t.priority} · {t.dueOn||'No due date recorded'}</p>
      </article>)}
      {!data.tasks.length&&<p className="text-sm text-muted-foreground">No assigned tasks were returned by the authenticated centre service.</p>}
     </section>}
     {allowed('staff_directory')&&<section className="rounded-xl border bg-card p-5 space-y-3">
      <h2 className="font-semibold">Centre staff directory</h2>
      <p className="text-xs text-muted-foreground">Limited staff identity fields only; never use this list for payroll or identity verification.</p>
      <div className="grid gap-2 sm:grid-cols-2">{data.staff.map(s=><article key={s.id+':'+s.role} className="rounded-lg border p-3">
       <p className="text-sm font-semibold">{s.name||'Staff account'}</p>
       <p className="break-all text-xs text-muted-foreground">{s.role} · {s.email||'Email not recorded'}</p>
      </article>)}</div>
      {!data.staff.length&&<p className="text-sm text-muted-foreground">No verified staff entries found.</p>}
     </section>}
     {allowed('view_schedule')&&<section className="rounded-xl border bg-card p-5 space-y-3">
      <h2 className="font-semibold">Published classroom plan (Pakistan local time)</h2>
      <p className="text-xs text-muted-foreground">A scheduled lecture is not a created Teams meeting or confirmed attendance.</p>
      {data.schedule.map(s=><article key={s.id} className="rounded-lg border p-3">
       <p className="font-medium text-sm">{s.module}</p><p className="text-xs text-muted-foreground">Day {s.day} · {s.start}–{s.end} · {s.room||'Room not assigned'}</p>
      </article>)}
      {!data.schedule.length&&<p className="text-sm text-muted-foreground">No scheduled classes were returned for this centre.</p>}
     </section>}
     {allowed('view_leave_summary')&&<section className="rounded-xl border bg-card p-5 space-y-3">
      <h2 className="font-semibold">HR leave summary</h2>
      <p className="text-sm text-muted-foreground">Aggregate status only. No personal leave reasons, medical records or employment decisions are disclosed.</p>
      <p className="text-sm">Pending: {data.leaveSummary.pending} · Approved: {data.leaveSummary.approved} · Rejected: {data.leaveSummary.rejected}</p>
     </section>}
     {allowed('prepare_compliance')&&<section className="rounded-xl border bg-card p-5">
      <h2 className="font-semibold">Prepare teaching and compliance evidence</h2>
      <p className="mt-2 text-sm text-muted-foreground">Assist your director with checklists and source references. You cannot mark an external board approved, issue qualifications or certify staff.</p>
      <Link className="mt-3 inline-flex min-h-11 items-center rounded-lg border px-3 text-sm hover:bg-accent" to="/office/compliance-preparation">View preparation guidance</Link>
     </section>}
     <p className="text-xs text-muted-foreground">Personal permission revision: {data.revision}. A change becomes effective only after the server confirms it; menu visibility is not a substitute for row-level security.</p>
    </div>}
    <AddStaffModal open={inviteOpen} onOpenChange={setInviteOpen} onStaffAdded={()=>setRevision(v=>v+1)}/>
   </>}
  </div>
 </DashboardLayout>;
}
