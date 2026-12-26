import {useState} from 'react';
import type {Proposal} from '@/lib/learning/intakeReview';
import type {Coverage} from '@/lib/learning/intakeCoverage';
import type {WeeklyReview} from '@/lib/learning/weeklyPreview';
import type {StaffTaskDraft} from '@/lib/admissionsTaskHandoff';

export default function WeeklyBoard({rows,preview,coverage,prepare}:{
 rows:Proposal[]; preview:Map<string,WeeklyReview>; coverage:Map<string,Coverage>;
 prepare:(draft:StaffTaskDraft)=>void;
}){
 const [changes,onlyChanges]=useState(false);
 const placed=rows.flatMap(row=>{
  const slot=preview.get(row.module_id)?.candidate;
  return slot?[{row,slot}]:[];
 }).sort((a,b)=>a.slot.start.localeCompare(b.slot.start)||a.row.room.localeCompare(b.row.room));
 const moved=placed.filter(x=>x.slot.changed);
 const unresolved=rows.length-placed.length;
 return <details className="rounded-xl border bg-card p-3">
  <summary className="min-h-11 cursor-pointer py-2 font-semibold">Weekly room plan · {moved.length} changes · {unresolved} without a slot</summary>
  <p className="text-sm">First proposed dates in Pakistan time. These are recurring options. Staff must verify teaching rights, availability, room capacity, holidays and the term end.</p>
  <label className="flex min-h-11 items-center gap-2"><input type="checkbox" checked={changes} onChange={e=>onlyChanges(e.target.checked)}/>Show moved sessions only</label>
  <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-5">
   {['Monday','Tuesday','Wednesday','Thursday','Friday'].map((label,i)=>{
    const entries=(changes?moved:placed).filter(x=>new Date(x.slot.date+'T00:00:00Z').getUTCDay()===i+1);
    return <section key={label} className="min-w-0 space-y-2 rounded-xl bg-muted/60 p-2">
     <h4 className="font-semibold">{label} · {entries.length}</h4>
     {entries.map(({row,slot})=>{
      const info=coverage.get(row.module_id);
      const when=slot.date+' '+slot.start+'–'+slot.end;
      const prior=row.proposed_on+' '+row.start_time.slice(0,5);
      const actions=[info?.assigned?'Verify linked tutor credentials and availability':'Find an eligible tutor',info?.published?'Check lesson coverage':'Review the lesson draft','Check room, cohort and term dates'];
      return <div key={row.module_id} className="space-y-1 rounded-lg border bg-card p-3 text-sm [overflow-wrap:anywhere]">
       <strong>{row.module_code} · {row.room}</strong>
       <p>{row.module_title}</p><p className="font-semibold tabular-nums">{when}</p>
       {slot.changed&&<p className="text-muted-foreground">From {prior}</p>}
       <p>{actions[0]}</p>
       <button className="min-h-11 font-semibold underline" onClick={()=>prepare({
        title:('Weekly review · '+row.module_code).slice(0,100),
        detail:row.module_title+' · '+prior+' → '+when+' PKT · '+row.room+' · '+row.capacity+' seats. '+actions.join('. ')+'. This proposal reserves no room or tutor.'
       })}>Review with staff</button>
      </div>
     })}
    </section>
   })}
  </div>
 </details>;
}
