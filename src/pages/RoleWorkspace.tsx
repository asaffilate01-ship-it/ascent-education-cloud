import {useCheckSubjects} from '@/components/labs/SubjectDesk';
import {labVisible} from '@/lib/labs/subjectAccess';
import RoleDirectory from '@/components/layout/RoleDirectory';
import {NAV_CONFIG} from '@/components/layout/DashboardSidebar';
import {workspacePath} from '@/lib/workspaceContext';
import StaffTaskBoard from '@/components/StaffTaskBoard';
import WorkspaceActions from '@/components/WorkspaceActions';
import {useEffect,useRef,useState} from 'react';
import {Button} from '@/components/ui/button';
import {Link,useLocation} from 'react-router-dom';
import DashboardLayout from '@/components/layout/DashboardLayout';
import {useAuth,ROLE_HOME,ROLE_LABELS} from '@/contexts/AuthContext';
import {Input} from '@/components/ui/input';
import {workspaceCatalog} from '@/lib/workspaceCatalog';
import {ArrowRight,Star} from 'lucide-react';
import {workspaceServiceMatches,combineWorkspaceGroups} from '@/lib/workspaceDirectory';
import {activeRoleVerified} from '@/lib/roleMembership';
export default function RoleWorkspace(){
 const {user}=useAuth();
 // /workspace is shared by all roles; never show another role's tools when
 // its membership has been withdrawn or the active claim is inconsistent.
 if(!user?.id||!activeRoleVerified(user))
  return <DashboardLayout title="My workspace" subtitle="Role-verified services">
   <p role="alert" className="rounded-xl border bg-card p-5 text-sm">Your active workspace role could not be verified. Switch to a role currently assigned to your account or contact your centre administrator. No role-specific services are shown.</p>
  </DashboardLayout>;
 return <Workspace key={`${user.id}:${user.tenantId}:${user.role}:${user.roles.join(',')}`}/>;
}
function Workspace(){
 const {user}=useAuth();const location=useLocation();const [search,setSearch]=useState(''),[area,setArea]=useState('all');
 const searchInput=useRef<HTMLInputElement>(null);
 const storageKey=JSON.stringify(['workspace-favourites-v1',user?.id,user?.tenantId,user?.role]);
 const [onlySaved,setOnlySaved]=useState(false);
 const [saved,setSaved]=useState<string[]>(()=>{
  try{
   const paths:unknown=JSON.parse(sessionStorage.getItem(storageKey)||'[]');
   return Array.isArray(paths)?paths.filter((path):path is string=>typeof path==='string'):[];
  }catch{return [];}
 });
 const [notice,setNotice]=useState('');
 const toggle=(path:string,label:string)=>{
  const removing=saved.includes(path);
  const next=removing?saved.filter(item=>item!==path):[...saved,path];
  setSaved(next);
  const message=removing?label+' removed from favourites.':label+' saved to favourites.';
  try{sessionStorage.setItem(storageKey,JSON.stringify(next));setNotice(message);}
  catch{setNotice(message+' Changes only last on this page.');}
 };
 const clear=()=>{setOnlySaved(false);setSearch('');setArea('all');searchInput.current?.focus();};
 useEffect(()=>{
  const focusSearch=(event:KeyboardEvent)=>{
   if(event.key!=='/'||event.altKey||event.ctrlKey||event.metaKey||event.defaultPrevented)return;
   const target=event.target as HTMLElement|null;
   if(target?.closest?.('input,textarea,select,[contenteditable="true"]'))return;
   event.preventDefault();searchInput.current?.focus();
  };
  document.addEventListener('keydown',focusSearch);
  return()=>document.removeEventListener('keydown',focusSearch);
 },[]);
 const curated=user?workspaceCatalog[user.role]||[]:[];
 const extra=user?(NAV_CONFIG[user.role]||[]).map(g=>({title:g.title||'Other services',items:g.items.map(i=>({label:i.label,to:i.path,description:'Open your authorised workspace.'}))})):[];
 const access=useCheckSubjects(true);
 const groups=combineWorkspaceGroups(curated,extra).map(group=>({...group,items:group.items.filter(item=>labVisible(item.to,access.allowed,user?.role??''))})).filter(group=>group.items.length);
 const favouriteCount=groups.flatMap(g=>g.items).filter(i=>saved.includes(i.to)).length;
 const shown=groups.filter(g=>area==='all'||g.title===area).map(g=>({
  ...g,items:g.items.filter(i=>(!onlySaved||saved.includes(i.to))&&workspaceServiceMatches(i.label,i.description,g.title,search))
 })).filter(g=>g.items.length);
 const total=groups.reduce((n,g)=>n+g.items.length,0),count=shown.reduce((n,g)=>n+g.items.length,0);
 return <DashboardLayout title="My workspace" subtitle={user?ROLE_LABELS[user.role]:'Sign in'}>
 <div className="space-y-6">

  <RoleDirectory/>
  <section className="rounded-2xl border border-border/70 bg-card p-4 shadow-sm sm:p-5" aria-labelledby="workspace-intro">
   <div className="flex flex-wrap items-start justify-between gap-4">
    <div className="max-w-2xl">

     <div className="mt-2 flex flex-wrap gap-2 text-xs font-medium"><span className="rounded-md border bg-background px-2 py-1">{user?.role==='superadmin'?'Platform Owner':user&&ROLE_LABELS[user.role]}</span><span className="rounded-md border bg-background px-2 py-1">{total} services in this role</span></div>
     <h2 id="workspace-intro" className="mt-2 text-xl font-bold">Find your next task</h2>
     <p className="mt-2 text-sm leading-relaxed text-muted-foreground">Star a service to keep it handy in this tab. Favourites are separate for each role.</p>
    </div>
    {user&&<Link className="inline-flex min-h-11 items-center rounded-lg border px-4 text-sm font-semibold hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" to={ROLE_HOME[user.role]}>Back to my dashboard</Link>}
   </div>
   {!!groups.length&&<div aria-label="Find workspace services" className="mt-3 space-y-2 border-t pt-4">
    <div className="grid gap-4 md:grid-cols-[1.5fr_1fr]">
     <label className="block text-sm font-semibold">Find a service
      <Input ref={searchInput} type="search" maxLength={120} className="mt-2 min-h-11" placeholder="Search by name or task…" value={search} onChange={e=>setSearch(e.target.value)}/>
     </label>
     <label className="block text-sm font-semibold">Service area
      <select className="mt-2 block min-h-11 w-full min-w-0 rounded-lg border bg-background px-3 text-sm" value={area} onChange={e=>setArea(e.target.value)}>
       <option value="all">All service areas</option>{[...new Set(groups.map(g=>g.title))].map(title=><option key={title} value={title}>{title} ({groups.find(g=>g.title===title)?.items.length||0})</option>)}
      </select>
     </label>
    </div>
    <div className="flex flex-wrap items-center justify-between gap-3">
     <Button type="button" variant={onlySaved?'default':'outline'} className="min-h-11 gap-2" aria-pressed={onlySaved} onClick={()=>setOnlySaved(!onlySaved)}>
      <Star aria-hidden="true" className="size-4"/>Favourites ({favouriteCount})
     </Button>
     <span className="sr-only" aria-live="polite">{notice}</span>
     <p role="status" aria-atomic="true" className="text-sm text-muted-foreground">{count} of {total} services shown for your role</p>
     {(onlySaved||search||area!=='all')&&count>0?<Button variant="outline" className="min-h-11" onClick={clear}>Clear service filters</Button>:
      <p className="hidden text-xs text-muted-foreground sm:block">Tip: press / to search</p>}
    </div>
   </div>}
  </section>
  <div hidden={onlySaved||!!search||area!=='all'} className="space-y-6"><StaffTaskBoard/><WorkspaceActions/></div>
  {!groups.length&&<p>Use your dashboard and role menu to open your assigned specialist work.</p>}
  {!!groups.length&&!shown.length&&<section className="rounded-xl border bg-card p-6">
   <h2 className="text-lg font-bold">{onlySaved&&!favouriteCount?'No favourites yet':'No services match this search'}</h2>
   <p className="mt-2 text-sm text-muted-foreground">{onlySaved&&!favouriteCount?'Clear the filters and use the star beside any service.':'Try different words or return to all the services available for your current role.'}</p>
   <Button className="mt-4 min-h-11" variant="outline" onClick={clear}>Clear service filters</Button>
  </section>}
  {shown.map((g,index)=><section key={g.title} aria-labelledby={`workspace-group-${index}`}>
   <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2 border-b pb-3">
    <h2 id={`workspace-group-${index}`} className="text-lg font-bold">{g.title}</h2>
    <span className="text-xs tabular-nums text-muted-foreground">{g.items.length} services</span>
   </div>
   <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
    {g.items.map(i=><div key={i.to} className="relative flex min-w-0 rounded-xl border bg-card shadow-sm transition-colors hover:border-primary/50">
     <Link aria-label={i.label} title={i.description} to={workspacePath(i.to,location.search)}
      className="group flex min-h-20 min-w-0 flex-1 flex-col rounded-xl p-4 pr-1 transition-colors hover:border-primary/40 hover:bg-accent/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
     <div className="flex items-start justify-between gap-2"><h3 className="min-w-0 break-words text-sm font-bold group-hover:text-primary">{i.label}</h3><ArrowRight className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true"/></div>
     <p className="mt-2 break-words text-sm leading-relaxed text-muted-foreground">{i.description}</p>
    </Link>
    <button type="button" className="m-1 grid size-11 shrink-0 place-items-center rounded-lg hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring" aria-label={'Favourite '+i.label} aria-pressed={saved.includes(i.to)} onClick={()=>toggle(i.to,i.label)}>
     <Star className={saved.includes(i.to)?'size-5 fill-primary text-primary':'size-5 text-muted-foreground'} aria-hidden="true"/>
    </button>
   </div>)}
   </div>
  </section>)}
 </div>
 </DashboardLayout>;
}
