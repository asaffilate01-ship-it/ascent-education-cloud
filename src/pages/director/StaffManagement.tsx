import GrossPreparation from '@/components/finance/GrossPreparation';
import TeachingRateRegister from '@/components/finance/TeachingRateRegister';
import TeachingTimesheets from '@/components/lecturer/TeachingTimesheets';
import {useMemo,useState} from 'react';
import {matchesLocalSearch} from '@/lib/localSearch';
import {Link,useSearchParams} from 'react-router-dom';
import DashboardLayout from '@/components/layout/DashboardLayout';
import DataTable from '@/components/ui/DataTable';
import StatCard from '@/components/ui/StatCard';
import {Users,Shield,Search,BookOpen} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {useAuth,ROLE_LABELS} from '@/contexts/AuthContext';
import {useSupabaseQuery} from '@/hooks/useSupabaseQuery';
import AddStaffModal from '@/components/modals/AddStaffModal';
import type {UserRole} from '@/types/platform';

type StaffMember={id:string;name:string;email:string;roleLabels:string;roles:UserRole[];tenantId:string|null;moduleCount:number};
const staffRoles=new Set<UserRole>([
 'centre_director','admissions_admin','lecturer','assessor','programme_leader','iqa_officer',
 'welfare_officer','security_officer','exams_officer','finance_officer','marketing_officer',
 'office_admin','hr_officer','secretary',
 'superadmin',
]);
export default function StaffManagement(){
 const {user}=useAuth();
 return <ScopedStaffDirectory key={[user?.id,user?.tenantId,user?.role,user?.roles?.join(',')].join(':')}/>;
}
function ScopedStaffDirectory(){
 const {user,loading:authLoading}=useAuth();
 const [params]=useSearchParams();
 const verified=!authLoading&&!!user&&user.roles?.includes(user.role)===true;
 const platform=verified&&user?.role==='superadmin';
 const requested=platform?params.get('centre'):null;
 const centreQuery=useSupabaseQuery('tenants',{enabled:!!requested&&platform,select:'id,name,status',filters:[{column:'id',operator:'eq',value:requested||''}]});
 const centre=platform&&requested&&!centreQuery.loading&&!centreQuery.error&&centreQuery.data.length===1&&centreQuery.data[0].id===requested?centreQuery.data[0]:null;
 const scoped=verified&&!!user?.tenantId&&['centre_director','programme_leader'].includes(user.role);
 const allowed=!!user&&(platform||scoped);
 const canInvite=!!user&&['superadmin','centre_director'].includes(user.role)&&user.roles?.includes(user.role);
 const [search,setSearch]=useState(''),[page,setPage]=useState(0),[addOpen,setAddOpen]=useState(false);
 const [roleFilter,setRoleFilter]=useState<UserRole|'all'>('all');
 const scopeId=platform?centre?.id:user?.tenantId;
 const scope=scopeId?[{column:'tenant_id',operator:'eq' as const,value:scopeId}]:[];
 const ready=allowed&&(!requested||!!centre);
 // Platform-wide enumeration is only used for an active, verified superadmin.
 const profileQuery=useSupabaseQuery('profiles',{
  enabled:ready,select:'id,user_id,tenant_id,full_name,email',filters:scope,orderBy:{column:'full_name',ascending:true},
 });
 const ids=[...new Set(profileQuery.data.map(p=>p.user_id))];
 const roleQuery=useSupabaseQuery('user_roles',{
  enabled:ready&&!profileQuery.loading&&!profileQuery.error&&ids.length>0,
  select:'id,user_id,tenant_id,role',filters:[{column:'user_id',operator:'in',value:ids}],
 });
 const moduleQuery=useSupabaseQuery('modules',{enabled:ready,select:'id,tenant_id,lecturer_id',filters:scope});
 const loading=profileQuery.loading||roleQuery.loading||moduleQuery.loading;
 const error=profileQuery.error||roleQuery.error||moduleQuery.error;
 const staff=useMemo(()=>{
  const profiles=profileQuery.data.filter(p=>platform||p.tenant_id===user?.tenantId);
  const byId=new Map(profiles.map(p=>[p.user_id,p]));
  const roles=new Map<string,Set<UserRole>>();
  for(const row of roleQuery.data){
   const profile=byId.get(row.user_id);
   if(!profile||!staffRoles.has(row.role))continue;
   // Only centre-verified membership or the explicit global owner role is counted.
   if(row.role==='superadmin' ? row.tenant_id!==null : !profile.tenant_id||row.tenant_id!==profile.tenant_id)continue;
   if(!roles.has(row.user_id))roles.set(row.user_id,new Set());
   roles.get(row.user_id)!.add(row.role);
  }
  const assigned=new Map<string,number>();
  for(const mod of moduleQuery.data){
   if(!mod.lecturer_id||!byId.has(mod.lecturer_id)||mod.tenant_id!==byId.get(mod.lecturer_id)?.tenant_id)continue;
   assigned.set(mod.lecturer_id,(assigned.get(mod.lecturer_id)||0)+1);
  }
  return profiles.filter(p=>roles.has(p.user_id)).map(p=>{
   const memberships=[...(roles.get(p.user_id)||[])];
   return {id:p.user_id,name:p.full_name||'Staff member',email:p.email||'',
    roles:memberships,roleLabels:memberships.map(r=>ROLE_LABELS[r]).join(', '),
    tenantId:p.tenant_id,moduleCount:assigned.get(p.user_id)||0} satisfies StaffMember;
  }).sort((a,b)=>a.name.localeCompare(b.name)||a.id.localeCompare(b.id));
 },[profileQuery.data,roleQuery.data,moduleQuery.data,platform,user?.tenantId]);
 const members=requested?staff.filter(s=>s.tenantId===centre?.id):staff;
 const availableRoles=[...new Set(members.flatMap(s=>s.roles))].sort((a,b)=>ROLE_LABELS[a].localeCompare(ROLE_LABELS[b]));
 const filtered=members.filter(s=>(roleFilter==='all'||s.roles.includes(roleFilter))&&matchesLocalSearch([s.name,s.email,s.roleLabels,s.tenantId||''].join(' '),search));
 const pages=Math.max(1,Math.ceil(filtered.length/20)),current=Math.min(page,pages-1);
 const columns=[
  {key:'name',label:'Staff member',render:(s:StaffMember)=><div><p className="font-semibold">{s.name}</p><p className="text-xs text-muted-foreground">{s.email}</p>{scoped&&<Link className="inline-flex min-h-11 items-center text-sm font-semibold text-primary underline underline-offset-4" to="/case-files" state={{caseRecord:{kind:s.roles.includes('lecturer')?'tutor':'staff',record:s.id,title:s.name}}}>Case file</Link>}</div>},
  {key:'roles',label:'Verified role memberships',render:(s:StaffMember)=><span className="text-sm">{s.roleLabels}</span>},
  {key:'modules',label:'Assigned modules',render:(s:StaffMember)=><span>{s.moduleCount}</span>},
  {key:'centre',label:'Centre',render:(s:StaffMember)=><span className="text-xs">{s.tenantId||'Global / legacy membership'}</span>},
 ];
 if(!allowed)return <DashboardLayout title="Staff directory"><p role="alert">A verified centre leadership or superadmin role is required to view staff. Centre leadership must have an assigned centre.</p></DashboardLayout>;
 if(error)return <DashboardLayout title="Staff directory"><div role="alert" className="space-y-3 rounded-lg border border-destructive p-4"><p>Staff memberships could not be verified. No partial staff list is shown.</p><Button variant="outline" onClick={()=>{void profileQuery.refetch();void roleQuery.refetch();void moduleQuery.refetch();}}>Retry staff directory</Button></div></DashboardLayout>;
 if(requested&&!centre&&!centreQuery.loading)return <DashboardLayout title="Staff directory"><p role="alert">Centre scope unavailable. Return to centre management and choose a verified centre.</p></DashboardLayout>;
 if(loading||!!requested&&centreQuery.loading)return <DashboardLayout title="Staff directory"><p role="status">Verifying centre staff and assigned roles…</p></DashboardLayout>;
 return <DashboardLayout title="Staff directory" subtitle={platform?'Authorised platform staff memberships':'Authorised staff belonging to this centre'}
  actions={canInvite&&!requested?<Button className="min-h-11" onClick={()=>setAddOpen(true)}>Invite or add staff</Button>:undefined}>
  {canInvite&&!requested&&<AddStaffModal open={addOpen} onOpenChange={setAddOpen}
   onStaffAdded={()=>{void profileQuery.refetch();void roleQuery.refetch();void moduleQuery.refetch();}}/>}
  {centre&&<section className="surface-card mb-5 space-y-3 p-4" aria-label="Staff onboarding">
   <h2 className="text-lg font-bold">{centre.name} · Staff onboarding</h2>
   <p className="text-sm">Centre status · {centre.status}. Counts cover visible memberships. Verify identity, written role authority, institutional sign-in and MFA separately before enabling access.</p>
   <ol className="grid gap-3 sm:grid-cols-2">{([
    ['centre_director','Confirm the authorised local signatory and access scope.'],
    ['hr_officer','Check consent, references and safeguarding records.'],
    ['admissions_admin','Verify application access and separation of duties.'],
    ['programme_leader','Check qualification permissions and curriculum mapping.'],
    ['lecturer','Review subject credentials, teaching sample and availability.'],
    ['assessor','Verify assessor competence and marking independence.'],
    ['iqa_officer','Verify independent quality review and sampling responsibility.'],
    ['welfare_officer','Confirm safeguarding escalation and cover.']
   ] as const).map(([role,step])=><li key={role} className="rounded-lg border p-3 text-sm">
    <strong>{ROLE_LABELS[role]} · {members.filter(s=>s.roles.includes(role)).length} listed</strong><p>{step}</p>
   </li>)}</ol>
   <p>No invitations, role grants or allocations are made from this view.</p>
   <Link className="inline-block py-3 underline" to="/landlord/onboarding">Return to centre management</Link>
  </section>}
  <section className="mb-5 rounded-lg border bg-card p-4">
   <h2 className="flex items-center gap-2 font-semibold"><Shield className="size-4"/>Role records, not employment status</h2>
   <p className="mt-2 text-sm text-muted-foreground">This list shows authorised account memberships, not verified employment, DBS clearance, active payroll or awarding-body accreditation. Roles are issued only through server-authorised workflows.</p>
   {user?.role==='centre_director'&&scoped&&<div className="mt-4 rounded-lg border bg-secondary/20 p-3 space-y-2"><h3 className="text-sm font-semibold">Recruitment and appointment preparation</h3><p className="text-sm text-muted-foreground">Review candidate enquiries and independent evidence before using the separate authorised staff invitation process. Evidence confirmation does not create an employment contract or grant access.</p><div className="flex flex-wrap gap-2"><Button variant="outline" asChild><Link to="/office/recruitment">Recruitment enquiries</Link></Button><Button variant="outline" asChild><Link to="/office/recruitment-evidence">Evidence review</Link></Button></div></div>}
   {platform&&!requested&&!user?.tenantId&&<p className="mt-2 text-xs text-muted-foreground">This platform view covers every centre. Open a centre to review its staff.</p>}
  </section>
  <div className="mb-5 grid grid-cols-1 min-[380px]:grid-cols-2 gap-3 lg:grid-cols-3">
   <StatCard label="Staff accounts" value={members.length} icon={Users}/>
   <StatCard label="Lecturer accounts" value={members.filter(s=>s.roles.includes('lecturer')).length} icon={BookOpen}/>
   <StatCard label="Role types recorded" value={new Set(members.flatMap(s=>s.roles)).size} icon={Shield}/>
  </div>
  {!requested&&<><TeachingTimesheets/>
      <TeachingRateRegister/>
      <GrossPreparation/></>}
  <section aria-label="Staff directory filters" className="mb-4 min-w-0 space-y-3 rounded-xl border bg-card p-3 sm:p-4">
  <label className="block max-w-xl text-sm font-semibold">Find staff or role
   <span className="relative mt-2 block"><Search className="absolute left-3 top-3 size-4 text-muted-foreground"/>
    <input aria-label="Find staff or role" type="search" maxLength={120} value={search}
     onChange={e=>{setSearch(e.target.value);setPage(0);}}
     className="min-h-11 w-full rounded-lg border bg-background pl-9 pr-3 text-sm"
     placeholder="Name, role or assigned centre"/>
   </span>
  </label>
  <div className="flex flex-wrap items-end gap-2"><label className="min-w-0 flex-[1_1_12rem] max-w-xl text-sm font-medium">Verified staff role<select value={roleFilter} onChange={e=>{setRoleFilter(e.target.value as UserRole|'all');setPage(0);}} className="mt-1 block min-h-11 w-full rounded-lg border bg-background px-3 py-2"><option value="all">All roles</option>{availableRoles.map(role=><option key={role} value={role}>{ROLE_LABELS[role]}</option>)}{roleFilter!=='all'&&!availableRoles.includes(roleFilter)&&<option value={roleFilter}>{ROLE_LABELS[roleFilter]} (no current records)</option>}</select></label><Button variant="outline" onClick={()=>{void profileQuery.refetch();void roleQuery.refetch();void moduleQuery.refetch();}}>Refresh staff</Button>{(search||roleFilter!=='all')&&<Button variant="ghost" onClick={()=>{setSearch('');setRoleFilter('all');setPage(0);}}>Clear filters</Button>}</div>
  </section>
  <p role="status" className="mb-3 text-sm text-muted-foreground">{filtered.length} of {members.length} authorised staff accounts match.</p>
  <DataTable data={filtered.slice(current*20,current*20+20)} columns={columns}
   emptyTitle="No staff memberships found" emptyDescription="No authorised staff records match the current centre and filters."/>
  {filtered.length>20&&<nav aria-label="Staff directory pages" className="mt-4 flex flex-wrap items-center gap-3">
   <Button variant="outline" disabled={current===0} onClick={()=>setPage(current-1)}>Previous staff</Button>
   <span>Page {current+1} of {pages}</span>
   <Button variant="outline" disabled={current+1>=pages} onClick={()=>setPage(current+1)}>Next staff</Button>
  </nav>}
  {user?.role==='programme_leader'&&<p className="mt-5 text-sm text-muted-foreground">Staff invitations require a centre director. Review teaching allocations in <Link to="/programme/modules" className="underline">programme modules</Link>.</p>}
 </DashboardLayout>;
}
