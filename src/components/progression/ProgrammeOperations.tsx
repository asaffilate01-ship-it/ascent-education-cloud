import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { CalendarDays, ClipboardList } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { operationalActions, reviewPlan } from '@/lib/programmeOperations';
import type { Preparation } from '@/lib/programmePreparation';
import type { Evidence } from '@/lib/deliveryEvidence';
import type { StaffTaskDraft } from '@/lib/admissionsTaskHandoff';
import { candidates } from '@/lib/learning/intakeReview';

type Props = { course: Preparation; report: Evidence; actor: string; assign: (task:StaffTaskDraft)=>void };
const days = ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];

function complete<T>(result: { error: unknown; data:T[]|null; count:number|null }) {
  if(result.error || !result.data || result.count!==result.data.length) throw Error('Incomplete timetable');
  return result.data;
}

export default function ProgrammeOperations({course,report,actor,assign}:Props) {
  const tenant = report.tenant;
  const [open,setOpen]=useState(false);
  const [priority,setPriority]=useState('P0');
  const plan=useQuery({
    queryKey:['programme-operations',tenant,actor,course.id,course.code],
    enabled:open, retry:false, gcTime:0,
    queryFn:async()=>{
      const [units, proposals, slots]=await Promise.all([
        supabase.from('modules').select('id,tenant_id,programme_id,title,status,lecturer_id',{count:'exact'}).eq('tenant_id',tenant).order('title'),
        supabase.from('uni_teaching_review_queue').select('tenant_id,programme_id,module_id,programme_code,room,proposed_on,start_time,end_time',{count:'exact'}).eq('tenant_id',tenant),
        supabase.from('scheduled_lectures').select('id,tenant_id,module_id,lecturer_id,day_of_week,start_time,end_time,room,academic_year,semester,is_active,effective_from,effective_until,cohort_reference',{count:'exact'}).eq('tenant_id',tenant).eq('is_active',true).order('day_of_week').order('start_time'),
      ]);
      return reviewPlan(report,course,complete(units),complete(proposals),complete(slots));
    }
  });
  const actions=operationalActions(course,report.totals);
  const candidate=Object.hasOwn(candidates,course.code)?candidates[course.code]:undefined;
  return <section aria-label={'Operations for '+course.code} className="my-3 min-w-0 space-y-3 [overflow-wrap:anywhere]">
    <Button variant="outline" aria-expanded={open} className="h-auto min-h-11 max-w-full whitespace-normal" onClick={()=>setOpen(!open)}>
      <CalendarDays className="mr-2 size-4 shrink-0"/>{open?'Close delivery review':'Review modules and timetable'}
    </Button>
    {open&&<>
      <p className="text-sm">Proposals are private. Times are in Pakistan time. Tutor links and saved slots still need independent checks.</p>
      {plan.isFetching?<p role="status">Comparing centre records…</p>:plan.isError||!plan.data?
        <div role="alert">The module and timetable records could not be reconciled. Refresh delivery records if the programme has changed.
          <Button variant="outline" onClick={()=>void plan.refetch()}>Retry comparison</Button></div>:
        <div className="grid gap-3 xl:grid-cols-2">
          {!plan.data.length&&<p>No modules are registered for this programme.</p>}
          {plan.data.map(m=><div key={m.id} className="min-w-0 rounded-xl border bg-card p-3 text-sm">
            <h4 className="font-semibold">{m.title}</h4>
            <p><span className="capitalize">{m.status}</span> · {m.linked?'Tutor linked':'No tutor linked'} · {m.times.length} active timetable entries</p>
            {m.proposal?<div className="mt-2 rounded-lg bg-secondary p-3">
              <p>Proposed · {m.proposal.proposed_on} · {m.proposal.start_time.slice(0,5)}–{m.proposal.end_time.slice(0,5)} · {m.proposal.room}</p>
              <p className={m.overlaps?'font-semibold text-destructive':''}>{m.overlaps} potential overlaps across centre proposals and saved classes</p>
              <Link className="inline-flex min-h-11 items-center font-semibold text-primary underline" to={'/director/course-content?'+new URLSearchParams({programme:course.id,proposal:m.id})}>Review private lesson in creator</Link>
            </div>:<div><p>No proposed session.</p>
              <Link className="inline-flex min-h-11 items-center font-semibold text-primary underline" to={'/director/course-content?'+new URLSearchParams({programme:course.id,unit:m.id})}>Review module in creator</Link>
            </div>}
            {m.times.map((t,i)=><div className="mt-2 border-t pt-2" key={i}>
              <p>Saved · {days[t.day-1]} · {t.start.slice(0,5)}–{t.end.slice(0,5)} · {t.room||'No room recorded'}</p>
              <p>From {t.from}{t.until?' to '+t.until:''}</p>
              {t.mismatch&&<p className="font-semibold text-destructive">Tutor link differs from the booking</p>}
              {t.reasons.length>0&&<p className="font-semibold text-destructive">Check clashes · {t.reasons.join(', ')}</p>}
            </div>)}
          </div>)}
        </div>}
      <h4 className="flex items-center gap-2 font-semibold"><ClipboardList className="size-4"/>Programme follow-ups</h4>
      <p className="text-sm">These counts guide review. Review existing tasks first. Choose New task to use the suggested instructions.</p>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Follow-up priority">
        {['P0','P1','P2'].map(level=><Button className="min-h-11" aria-pressed={priority===level} variant={priority===level?'default':'outline'} key={level} onClick={()=>setPriority(level)}>{level}</Button>)}
      </div>
      <div className="grid gap-3 xl:grid-cols-2">
      {actions.filter(a=>a.priority===priority).map(a=>{
        const qualification=a.path==='/director/specifications'?candidate:undefined;
        const path=qualification?a.path+'?candidate='+encodeURIComponent(course.code):a.path;
        const detail=qualification?a.detail+' Compare the candidate '+qualification.reference+' · '+qualification.award+'. '+qualification.gap:a.detail;
        return <div key={a.label} className="min-w-0 rounded-xl border bg-card p-3 text-sm">
          <h5 className="font-semibold">{a.label}</h5><p>{detail}</p>
          <div className="flex flex-wrap items-center gap-x-4">
            <Link className="inline-flex min-h-11 items-center font-semibold text-primary underline" to={path}>Open {a.label.toLowerCase()}</Link>
            <Button variant="outline" className="min-h-11 max-w-full whitespace-normal" aria-label={'Follow-ups for '+a.label} onClick={()=>assign({
              title:priority+' · '+course.code+' · '+a.label,
              detail:[detail,path,'Review only. Verify current records before acting.'].join('\n')
            })}>View tasks</Button>
          </div>
        </div>
      })}
      </div>
    </>}
  </section>;
}
