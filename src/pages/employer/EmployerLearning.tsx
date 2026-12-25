import {useEffect,useRef,useState} from 'react';
import type {SupabaseClient} from '@supabase/supabase-js';
import {Button} from '@/components/ui/button';
import {db} from '@/lib/db';
import {teachingSchools} from '@/lib/schoolRoutes';
import {workflowRows} from '@/lib/workflowRows';

type Employer={id:string;name:string;status:string};
type School={id:string;code:string;active:boolean};
type Course={id:string;school_id:string;title:string;active:boolean;approval_status:string};
type Account={id:string;employer_id:string;active:boolean};
type Offer={id:string;course_id:string;corporate_account_id:string;agreement_ref:string;seats:number;status:string;proposed_by:string;seat_revision:number};
type Seat={offer_id:string;employee_reference:string;invitation_status:string};
type Register={schools:School[];courses:Course[];accounts:Account[];offers:Offer[];seats:Seat[]};

const field='block mt-1 w-full min-h-11 rounded-lg border bg-background px-3 py-2 text-base';
export default function EmployerLearning({tenant,actor,employers}:{tenant:string;actor:string;employers:Employer[]}){
 const [open,setOpen]=useState(false);
 const [records,setRecords]=useState<Register>();
 const [school,setSchool]=useState('');
 const [revision,setRevision]=useState(0);
 const [failure,setFailure]=useState(false);
 const [notice,setNotice]=useState('');
 const [busy,setBusy]=useState(false);
 const lock=useRef(false);
 useEffect(()=>{
  if(!open)return;
  let current=true;
  const read=async<T,>(table:string,columns:string,sort:string)=>{
   const result=await workflowRows(db as unknown as SupabaseClient,table,tenant,()=>current,'id,tenant_id,'+columns,sort);
   if(result.error||result.data.some(r=>r.tenant_id!==tenant||!r.id))throw Error();
   return result.data as T[];
  };
  Promise.all([
   read<School>('schools','active,code','code'),
   read<Course>('course_catalogue','school_id,active,approval_status,title','title'),
   read<Account>('corporate_learning_accounts','employer_id,active','created_at'),
   read<Offer>('corporate_course_offers','course_id,corporate_account_id,agreement_ref,seats,status,proposed_by,seat_revision','agreement_ref'),
   read<Seat>('corporate_seat_allocations','offer_id,employee_reference,invitation_status','employee_reference'),
  ]).then(([schools,courses,accounts,offers,seats])=>{
   if(current)setRecords({schools,courses,accounts,offers,seats});
  }).catch(()=>{if(current)setFailure(true)});
  return ()=>{current=false};
 },[tenant,actor,open,revision]);

 function refresh(){
  setRecords(undefined);setFailure(false);setRevision(r=>r+1);
 }
 async function submit(action:string,form:HTMLFormElement,offer?:Offer){
  if(lock.current||!records)return;
  const data=new FormData(form);
  const value=(name:string)=>String(data.get(name)||'').trim();
  const refs=value('codes').split(/[\s,]+/).map(s=>s.toUpperCase());
  if(offer&&action!=='confirm'&&(refs.length>100||new Set(refs).size!==refs.length||refs.some(r=>!/^[A-Z0-9][A-Z0-9_-]{2,39}$/.test(r)))){
   setNotice('Use up to 100 unique employee codes of 3–40 characters. Start with a letter or number.');return;
  }
  lock.current=true;setBusy(true);setNotice('');
  try{
   const result=await db.rpc('manage_uni_corporate_training',{
    p_tenant:tenant,p_action:action,
    ...(offer?{p_offer:offer.id,p_revision:offer.seat_revision}:{p_employer:value('employer'),p_course:value('course'),p_capacity:Number(value('capacity'))}),
    ...(['propose','confirm'].includes(action)?{p_evidence:value('evidence')}:{p_refs:refs}),
   });
   const row=result.data;
   if(result.error||row?.tenant!==tenant||row?.actor!==actor||row?.action!==action||!row?.offer||
    (offer&&row.offer!==offer.id)||row.revision!==(offer?offer.seat_revision+1:0))throw Error();
   setNotice('Change recorded. No invitation or enrolment was created.');
  }catch{setNotice('Change unconfirmed. Check refreshed capacity, status and references before trying again.')}
  finally{refresh();setBusy(false);lock.current=false}
 }
 const verified=employers.filter(e=>e.status==='verified');
 const usable=(c:Course)=>c.active&&['approved','published'].includes(c.approval_status)&&records?.schools.some(s=>s.id===c.school_id&&s.active&&teachingSchools.some(t=>t.slug===s.code));
 const courses=records?.courses.filter(c=>usable(c)&&records.schools.some(s=>s.id===c.school_id&&s.code===school))||[];
 const evidence=<label>Evidence reference<input className={field} name="evidence" required minLength={5} maxLength={80} placeholder="Agreement or independent review ID"/></label>;
 return <section aria-label="Corporate training" className="rounded-xl border bg-card p-4 space-y-4 [overflow-wrap:anywhere]">
  <h2 className="text-xl font-bold">Corporate training</h2>
  <p>Reserve places for verified employers. Use internal codes only. Invitations, enrolment and billing are separate.</p>
  <Button variant="outline" disabled={busy} aria-expanded={open} onClick={()=>{refresh();setOpen(!open)}}>{open?'Close seat register':'Open seat register'}</Button>
  {open&&<>
   <Button disabled={busy} variant="ghost" onClick={refresh}>Refresh register</Button>
   {notice&&<p role="status">{notice}</p>}
   {failure?<p role="alert">Could not verify training records. Refresh the register.</p>:!records?<p>Checking training records…</p>:<>
    {!verified.length?<p>Verify an employer in the register before proposing training.</p>:
    <form className="grid gap-3 sm:grid-cols-2" onSubmit={e=>{e.preventDefault();void submit('propose',e.currentTarget)}}>
     <label>Verified employer<select className={field} name="employer" required defaultValue=""><option value="">Choose employer</option>{verified.map(e=><option key={e.id} value={e.id}>{e.name}</option>)}</select></label>
     <label>Training school<select className={field} value={school} onChange={e=>setSchool(e.target.value)} required><option value="">Choose school</option>{teachingSchools.map(s=><option key={s.slug} value={s.slug}>{s.title}</option>)}</select></label>
     {school&&!courses.length&&<p role="status">No active, approved corporate course for this school.</p>}
     {courses.length>0&&<>
      <label>Approved course<select key={school} className={field} name="course" defaultValue="" required><option value="">Choose course</option>{courses.map(c=><option key={c.id} value={c.id}>{c.title}</option>)}</select></label>
      <label>Agreed places<input className={field} type="number" name="capacity" min={1} max={1000} required/></label>
      {evidence}<Button className="self-end" disabled={busy}>Propose agreement</Button>
     </>}
    </form>}
    <h3 className="font-bold">Training agreements</h3>
    {!records.offers.length&&<p>No agreements recorded.</p>}
    {records.offers.map(o=>{
     const course=records.courses.find(c=>c.id===o.course_id);
     const account=records.accounts.find(a=>a.id===o.corporate_account_id);
     const company=employers.find(e=>e.id===account?.employer_id);
     const ready=company?.status==='verified'&&account?.active&&course&&usable(course);
     const seats=records.seats.filter(s=>s.offer_id===o.id&&s.invitation_status!=='released');
     const reserved=seats.filter(s=>s.invitation_status==='reserved');
     return <article key={o.id} className="border-t pt-3 space-y-2">
      <h4 className="font-semibold">{company?.name||'Employer unavailable'} · {course?.title||'Course unavailable'}</h4>
      <p>{o.agreement_ref} · {o.status} · {seats.length} of {o.seats} places used</p>
      {!ready&&<p>New reservations paused. Check employer and course approval.</p>}
      {ready&&o.status==='proposed'&&(o.proposed_by===actor?<p>Awaiting another centre director’s review.</p>:
       <form onSubmit={e=>{e.preventDefault();void submit('confirm',e.currentTarget,o)}}>{evidence}<Button disabled={busy}>Confirm reviewed agreement</Button></form>)}
      {o.status==='confirmed'&&<>
       {reserved.length>0&&<p>Reserved codes · {reserved.map(s=>s.employee_reference).join(', ')}</p>}
       {['reserve','release'].filter(action=>action==='reserve'?ready&&seats.length<o.seats:reserved.length>0).map(action=>
        <form key={action} className="grid gap-2 sm:grid-cols-[1fr_auto] sm:items-end" onSubmit={e=>{e.preventDefault();void submit(action,e.currentTarget,o)}}>
         <label>Employee codes to {action}<textarea className={field} name="codes" required maxLength={4100} placeholder="Separate codes with commas"/></label>
         <Button variant="outline" disabled={busy}>{action==='reserve'?'Reserve seats':'Release seats'}</Button>
        </form>)}
      </>}
     </article>
    })}
   </>}
  </>}
 </section>
}
