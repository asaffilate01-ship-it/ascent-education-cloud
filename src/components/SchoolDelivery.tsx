import {Link} from 'react-router-dom';
import {useSupabaseQuery} from '@/hooks/useSupabaseQuery';
import {schoolDelivery} from '@/lib/learning/schoolDelivery';
import type {Tables} from '@/integrations/supabase/types';
import {Button} from '@/components/ui/button';

export default function SchoolDelivery({tenant,programmes,modules,director,choose}:{
 tenant:string;programmes:Tables<'programmes'>[];modules:Tables<'modules'>[];director:boolean;choose:(slug:string)=>void;
}){
 const filters=[{column:'tenant_id',operator:'eq' as const,value:tenant}];
 const lessons=useSupabaseQuery('unipathway_lessons',{select:'id,tenant_id,module_id,status',
   filters:[...filters,{column:'status',operator:'eq',value:'published'}]});
 const slots=useSupabaseQuery('scheduled_lectures',{select:'id,tenant_id,module_id,lecturer_id,is_active,effective_from,effective_until',
   filters:[...filters,{column:'is_active',operator:'eq',value:true}]});
 const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Karachi'}).format(new Date());
 const rows=schoolDelivery(tenant,programmes,modules,lessons.error||lessons.loading?null:lessons.data,
   slots.error||slots.loading?null:slots.data,today);
 const base=director?'/director':'/programme';
 return <details className="rounded-lg border p-3 text-sm">
   <summary className="cursor-pointer py-2 font-semibold">Teaching gaps across all 12 schools</summary>
   <p>Visible active LMS modules only. A timetable match requires the assigned teacher and a slot effective today in Pakistan. Check actual class dates and lesson coverage before offering places. Tuition tracks have a separate register.</p>
   {(lessons.loading||slots.loading)?<p role="status">Checking delivery records…</p>:
    rows.some(r=>r.noLesson===null||r.noSlot===null)&&<p role="alert">Some delivery records could not be verified. <Button variant="outline" onClick={()=>{void lessons.refetch();void slots.refetch()}}>Retry delivery checks</Button></p>}
   <div className="my-3 grid gap-3 lg:grid-cols-2">
   {rows.map(r=><div key={r.school.slug} className="rounded-lg border p-3">
     <button className="min-h-11 text-left font-semibold text-primary underline" onClick={e=>{
       choose(r.school.slug);
       e.currentTarget.closest('details')!.open=false;
       document.getElementById('school-filter')?.focus();
     }}>{r.school.title}</button>
     <p>{r.drafts} private outlines · {r.active} active programmes · {r.total} active programme modules</p>
     {r.mismatches>0&&<p className="font-semibold">Check module counts for {r.mismatches} programme(s)</p>}
     {r.total>0&&<p>Without teacher {r.unstaffed} · Without published lessons {r.noLesson??'unknown'} · Without matching slot {r.noSlot??'unknown'}</p>}
   </div>)}
   </div>
   <nav aria-label="Delivery actions" className="flex flex-wrap gap-4 text-primary underline">
     <Link to={base+'/course-content'}>Review lessons</Link><Link to={base+'/schedule'}>Check the timetable</Link>
     {director&&<Link to="/office/recruitment">Review tutor applications</Link>}
   </nav>
 </details>;
}
