import {useEffect,useState} from 'react';
import {Link} from 'react-router-dom';
import {supabase} from '@/integrations/supabase/client';
import {catalogueCoverage} from '@/lib/catalogueCoverage';

export default function CatalogueCoverage({tenant,programmes,choose}:{
  tenant:string;programmes:Parameters<typeof catalogueCoverage>[3];choose:(slug:string)=>void;
}){
  const [attempt,refresh]=useState(0);
  const [report,set]=useState<ReturnType<typeof catalogueCoverage>>();
  useEffect(()=>{
    if(!attempt)return;
    let current=true;
    set(undefined);
    Promise.all([
      supabase.from('schools').select('id,tenant_id,code,active',{count:'exact'}).eq('tenant_id',tenant),
      supabase.from('course_catalogue').select('id,tenant_id,school_id,external_code,approval_status,active',{count:'exact'}).eq('tenant_id',tenant),
    ]).then(([s,c])=>{
      if(!current)return;
      set(s.error||c.error||!s.data?.length||!c.data?.length||s.count!==s.data.length||c.count!==c.data.length
        ?null:catalogueCoverage(tenant,s.data,c.data,programmes));
    }).catch(()=>{if(current)set(null)});
    return ()=>{current=false};
  },[attempt,tenant,programmes]);
  return <div className="rounded-xl border bg-background p-4 text-sm">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 className="font-semibold">Centre catalogue and LMS</h2>
      <button className="min-h-11 rounded-lg bg-primary px-4 font-semibold text-primary-foreground" disabled={attempt>0&&report===undefined} onClick={()=>refresh(x=>x+1)}>{attempt?'Refresh catalogue':'Compare school records'}</button>
    </div>
    <p className="text-muted-foreground">Match local records by school and course code. A match does not authorise teaching or enrolment.</p>
    {attempt>0&&report===undefined&&<p role="status">Checking this centre…</p>}
    {report===null&&<p role="alert">Unable to verify the full catalogue. Check centre access, missing records or duplicate codes and retry.</p>}
    {report&&<>
      <p role="status" className="my-3 font-medium">{report.rows.filter(r=>r.registered).length} schools · {report.rows.reduce((n,r)=>n+r.matched,0)} matching programmes · {report.otherCourses} other courses · {report.otherProgrammes} other programmes</p>
      <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">
        {report.rows.map(r=><div key={r.school.slug} className="min-w-0 rounded-xl border bg-card p-3">
          <button className="min-h-11 text-left font-semibold text-primary underline underline-offset-4" onClick={()=>{choose(r.school.slug);document.getElementById('school-filter')?.focus()}}>{r.school.title}</button>
          <p>{!r.registered?'Missing school':r.active?'Active school':'Inactive school'} · {r.drafts} {r.drafts===1?"draft course":"draft courses"}</p>
          <p>{r.matched} of {r.courses} linked to local LMS programmes</p>
          {r.missing.length>0&&<p>Awaiting local mapping · {r.missing.join(', ')}</p>}
          {r.unmapped>0&&<p>{r.unmapped} LMS programmes without catalogue entries</p>}
        </div>)}
      </div>
      <Link to="/director/readiness" className="mt-2 inline-flex min-h-11 items-center font-semibold underline">Review launch evidence</Link>
    </>}
  </div>
}
