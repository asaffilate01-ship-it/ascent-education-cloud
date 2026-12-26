import {useEffect,useState} from 'react';
import {Link} from 'react-router-dom';
import {ClipboardList,Wallet,BookOpen} from 'lucide-react';
import {useAuth} from '@/contexts/AuthContext';
import {activeRoleVerified} from '@/lib/roleMembership';
import {db} from '@/lib/db';
import {reviewQueue,feeDraft,type ReviewRow} from '@/lib/courseReviewQueue';
import {Button} from '@/components/ui/button';
import StaffTaskBoard from '@/components/StaffTaskBoard';
import DashboardLayout from '@/components/layout/DashboardLayout';

export default function CourseFactory(){
 const {user}=useAuth();
 return <DashboardLayout title="Course Factory" subtitle="Check catalogue evidence and prepare fee reviews">
  {user?.tenantId && activeRoleVerified(user) && ['superadmin','centre_director'].includes(user.role)
    ? <Catalogue key={[user.tenantId,user.id,user.role].join('/')} tenant={user.tenantId}/>
    : <p role="alert">A verified centre and director or administrator role are required.</p>}
 </DashboardLayout>;
}
const control='block w-full min-h-11 rounded-lg border bg-background px-3';
function Catalogue({tenant}:{tenant:string}){
 const [rows,setRows]=useState<ReviewRow[]|null>(),[revision,refresh]=useState(0);
 const [query,search]=useState(''),[filter,select]=useState('all'),[opened,open]=useState('');
 useEffect(()=>{
  let current=true;
  async function load(){
   try{
    const [c,r]=await Promise.all([
      db.from('course_catalogue').select('id,tenant_id,title,course_family,external_code,price_pkr,approval_status,active,delivery_modes',{count:'exact'}).eq('tenant_id',tenant).order('title'),
      db.from('course_factory_reviews').select('id,tenant_id,course_id,review_stage,status,reviewer_id,reviewed_at',{count:'exact'}).eq('tenant_id',tenant)
    ]);
    if([c,r].some(x=>x.error||!Array.isArray(x.data)||x.data.length!==x.count))throw Error();
    if(current)setRows(reviewQueue(tenant,c.data,r.data));
   }catch{if(current)setRows(null)}
  }
  void load();return ()=>{current=false};
 },[tenant,revision]);
 if(rows===undefined)return <p role="status">Checking catalogue and review records…</p>;
 const reload=<Button variant="outline" onClick={()=>{open('');setRows(undefined);refresh(n=>n+1)}}>Refresh catalogue</Button>;
 if(!rows)return <div role="alert">Could not verify the full centre catalogue. Check access and retry. {reload}</div>;
 const visible=rows.filter(({course:c,priced,gaps})=>
   (filter==='all'||(filter==='price'?!priced:gaps.length>0)) &&
   [c.title,c.course_family,c.external_code].join(' ').toLowerCase().includes(query.trim().toLowerCase()));
 return <div className="space-y-5">
  <nav aria-label="Related director tools" className="flex flex-wrap gap-x-6 text-sm font-semibold underline">
   {['programmes','course-content','staff-access','schedule','employers','readiness'].map(path=>
    <Link key={path} className="inline-flex min-h-11 items-center capitalize" to={'/director/'+path}>{path.replace('-',' ')}</Link>)}
  </nav>
  <div className="grid gap-3 sm:grid-cols-3">{([
    ['all','All courses',rows.length,BookOpen],['price','Check price',rows.filter(x=>!x.priced).length,Wallet],
    ['review','Incomplete reviews',rows.filter(x=>x.gaps.length).length,ClipboardList]
  ] as const).map(([key,label,n,Icon])=><button key={key} aria-pressed={filter===key} onClick={()=>{select(key);open('')}}
    className="flex items-center gap-3 rounded-xl border bg-card p-4 text-left aria-pressed:ring-2 aria-pressed:ring-primary"><Icon aria-hidden/>{label}<strong className="ml-auto text-xl">{n}</strong></button>)}</div>
  <div className="flex flex-wrap items-end gap-3"><label className="flex-1">Search by title, code or family<input className={control} type="search" value={query} onChange={e=>{search(e.target.value);open('')}}/></label>{reload}</div>
  <p role="status">{visible.length} courses shown. Review records alone cannot open enrolment.</p>
  {visible.map(row=>{
   const c=row.course;
   return <article key={c.id} className="surface-card space-y-3 p-4 [overflow-wrap:anywhere]">
    <p className="text-sm">{c.external_code} · {c.course_family.replaceAll('_',' ')} · {c.approval_status} · {c.active?'Active':'Inactive'}</p>
    <h2 className="text-lg font-bold">{c.title}</h2>
    <p>{c.delivery_modes.join(' / ')||'Confirm delivery'} · {row.priced?'Catalogue PKR '+c.price_pkr?.toLocaleString('en-GB'):'Price to verify'}</p>
    <dl className="grid grid-cols-2 gap-2 md:grid-cols-4">{row.checks.map(check=>
     <div key={check.stage} className="rounded-lg border p-2 text-sm"><dt className="capitalize">{check.stage.replace('_',' ')}</dt><dd className={check.approved?'text-success':'font-semibold'}>{check.state}</dd></div>)}</dl>
    <Button variant="outline" aria-expanded={opened===c.id} onClick={()=>open(opened===c.id?'':c.id)}>{opened===c.id?'Close review':'Prepare fee review'}</Button>
    {opened===c.id&&<ReviewFees row={row}/>}
   </article>
  })}
 </div>;
}
function ReviewFees({row}:{row:ReviewRow}){
 const [online,setOnline]=useState(''),[centre,setCentre]=useState(''),[unit,setUnit]=useState('course');
 const [draft,setDraft]=useState<ReturnType<typeof feeDraft>>(null);
 if(draft)return <div><Button variant="outline" onClick={()=>setDraft(null)}>Edit proposal</Button><StaffTaskBoard initialDraft={draft}/></div>;
 return <div className="space-y-3">
  <p className="text-sm">Enter both proposed rates in whole rupees for the same period. Saving a staff task leaves all prices and approvals unchanged.</p>
  <div className="grid gap-3 sm:grid-cols-3">
   <label>Online PKR<input inputMode="numeric" className={control} maxLength={8} value={online} onChange={e=>setOnline(e.target.value)}/></label>
   <label>In class PKR<input inputMode="numeric" className={control} maxLength={8} value={centre} onChange={e=>setCentre(e.target.value)}/></label>
   <label>Per<select className={control} value={unit} onChange={e=>setUnit(e.target.value)}>{['course','month','paper','module'].map(u=><option key={u}>{u}</option>)}</select></label>
  </div>
  <Button disabled={!feeDraft(row,online,centre,unit)} onClick={()=>setDraft(feeDraft(row,online,centre,unit))}>Prepare private task</Button>
 </div>;
}
