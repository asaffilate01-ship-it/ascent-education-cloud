import {useEffect,useMemo,useRef,useState} from 'react';
import {Link} from 'react-router-dom';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {db} from '@/lib/db';
import ObjectivePracticeDesk from '@/components/learning/ObjectivePracticeDesk';
import {matchesLocalSearch} from '@/lib/localSearch';
import type {ProgrammeRow,ModuleRow,MaterialRow} from '@/lib/learning/courseContentCatalog';
import {moduleDeliveryRows,readDeliveryBatches,deliveryTotals,programmeDeliveryCoverage,type DeliveryRow,type DeliveryRecord,type SyllabusRecord,type ObjectiveRecord} from '@/lib/learning/moduleDeliveryInventory';
type Actor={id:string;tenantId:string;role:string};

export default function ModuleDeliveryDesk({actor,programmes,modules,initialProgramme=''}:{actor:Actor;programmes:ProgrammeRow[];modules:ModuleRow[];initialProgramme?:string}){
 const validProgramme=programmes.some(p=>p.id===initialProgramme)?initialProgramme:'';
 const [open,setOpen]=useState(!!validProgramme);
 return <section className="rounded-2xl border bg-card p-4 sm:p-5" aria-labelledby="delivery-desk-heading">
 <div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0"><p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Curriculum delivery</p><h2 id="delivery-desk-heading" className="mt-1 text-xl font-semibold">Module delivery workspace</h2><p className="mt-2 text-sm text-muted-foreground">See which modules have visible lessons, materials, assessments and syllabus evidence. Identify the next preparation task without treating a content count as academic approval.</p></div><Button variant="outline" aria-expanded={open} aria-controls={open?'delivery-desk-content':undefined} onClick={()=>setOpen(v=>!v)}>{open?'Close delivery inventory':'Open delivery inventory'}</Button></div>
 {open&&<div id="delivery-desk-content" className="mt-4"><DeliveryInventory actor={actor} programmes={programmes} modules={modules} initialProgramme={validProgramme}/></div>}
 </section>;
}
function DeliveryInventory({actor,programmes,modules,initialProgramme}:{actor:Actor;programmes:ProgrammeRow[];modules:ModuleRow[];initialProgramme:string}){
 const {id,tenantId,role}=actor;
 const [revision,setRevision]=useState(0),[evidenceModule,setEvidenceModule]=useState('');
 const [state,setState]=useState<{loading:boolean;error:boolean;rows:DeliveryRow[]}>({loading:true,error:false,rows:[]});
 const [query,setQuery]=useState(''),[programme,setProgramme]=useState(initialProgramme),[filter,setFilter]=useState('all'),[page,setPage]=useState(0);
 useEffect(()=>{
  let active=true;const current=()=>active;
  setState({loading:true,error:false,rows:[]});setEvidenceModule('');
  void(async()=>{
   try{
    const ids=modules.map(m=>m.id);
    const [lessons,briefs,syllabuses,materials]=await Promise.all([
     readDeliveryBatches<DeliveryRecord>(ids,group=>db.from('unipathway_lessons').select('id,tenant_id,module_id,status').eq('tenant_id',tenantId).in('module_id',group),current),
     readDeliveryBatches<DeliveryRecord>(ids,group=>db.from('unipathway_assessment_briefs').select('id,tenant_id,module_id,status').eq('tenant_id',tenantId).in('module_id',group),current),
     readDeliveryBatches<SyllabusRecord>(ids,group=>db.from('unipathway_exam_syllabuses').select('id,tenant_id,module_id,course_delivery_status,authorisation_status').eq('tenant_id',tenantId).in('module_id',group),current),
     readDeliveryBatches<MaterialRow>(ids,group=>db.from('unipathway_module_materials').select('id,tenant_id,module_id,publication_status').eq('tenant_id',tenantId).in('module_id',group),current),
    ]);
    const objectives=await readDeliveryBatches<ObjectiveRecord>(syllabuses.map(s=>s.id),group=>db.from('unipathway_syllabus_objectives').select('id,tenant_id,syllabus_id,objective_code').eq('tenant_id',tenantId).in('syllabus_id',group),current);
    const rows=moduleDeliveryRows(programmes,modules,{id,tenantId,role},lessons,materials.map(m=>({id:m.id,tenant_id:m.tenant_id,module_id:m.module_id,status:m.publication_status})),briefs,syllabuses,objectives);
    if(active)setState({loading:false,error:false,rows});
   }catch{if(active)setState({loading:false,error:true,rows:[]});}
  })();
  return()=>{active=false;};
 },[id,tenantId,role,programmes,modules,revision]);
 const totals=useMemo(()=>deliveryTotals(state.rows),[state.rows]);
 const coverage=useMemo(()=>programmeDeliveryCoverage(programmes,state.rows),[programmes,state.rows]);
 const deliveryFilters=useRef<HTMLSelectElement>(null);
 const visible=state.rows.filter(row=>(!programme||row.programme.id===programme)&&matchesLocalSearch([row.module.title,row.programme.title,row.programme.awarding_body].join(' '),query)&&(
  filter==='all'||filter==='gaps'&&row.gaps.length>0||filter==='lessons'&&row.lessons.published===0||filter==='materials'&&row.materials.published===0||filter==='briefs'&&row.briefs.published===0||filter==='syllabus'&&row.reviewedSyllabuses===0
 ));
 const last=Math.max(0,Math.ceil(visible.length/12)-1),currentPage=Math.min(page,last);
 const syllabusPath=role==='programme_leader'?'/programme/syllabuses':'/director/syllabuses';
 const assessmentPath=role==='programme_leader'?'/programme/assessments':'/director/assessment-management';
 const registryPath=role==='programme_leader'?'/programme/specifications':role==='superadmin'?'/landlord/specifications':'/director/specifications';
 return <div className="min-w-0 space-y-4">
 <div className="flex flex-wrap items-center justify-between gap-2"><p className="max-w-2xl text-xs text-muted-foreground">These are current RLS-visible records, not a complete syllabus-to-lesson mapping or an accreditation decision. Published records do not prove live student access. Hidden records may require a different authorised role.</p><Button variant="outline" disabled={state.loading} onClick={()=>setRevision(n=>n+1)}>Refresh delivery evidence</Button></div>
 {state.loading?<p role="status">Verifying module delivery records…</p>:state.error?<p role="alert" className="rounded-xl border border-destructive p-4 text-sm">Delivery records could not be fully verified. No partial coverage figures are shown. Refresh delivery evidence or ask your centre to verify schema and permissions.</p>:<>
 <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6" aria-label="Visible delivery totals">{[
 ['Modules',totals.modules],['Published lessons',totals.lessons],['Published resources',totals.materials],['Published briefs',totals.briefs],['Modules with reviewed syllabuses',totals.review],['Modules with recorded gaps',totals.gaps]
 ].map(([label,count])=><div key={label} className="min-w-0 rounded-xl border p-3"><p className="text-xs text-muted-foreground">{label}</p><p className="mt-1 text-xl font-semibold tabular-nums">{count}</p></div>)}</div>
 <section aria-labelledby="programme-coverage-heading" className="space-y-3 rounded-xl border bg-background p-3 sm:p-4">
  <div><h3 id="programme-coverage-heading" className="font-semibold">Programme delivery coverage</h3><p className="mt-1 text-xs leading-relaxed text-muted-foreground">Each measure counts distinct visible modules with at least one relevant record. Counts do not establish complete syllabuses, full teaching content, approval or learner access.</p></div>
  <div className="grid gap-3 lg:grid-cols-2">{coverage.map(p=><article key={p.programme.id} aria-label={'Programme coverage: '+p.programme.title} className="min-w-0 rounded-xl border p-3 [overflow-wrap:anywhere]">
   <p className="text-xs text-muted-foreground">{p.programme.awarding_body} · {p.programme.status}</p><h4 className="mt-1 font-medium">{p.programme.title}</h4>
   {p.modules===0?<p className="my-3 text-sm text-muted-foreground">No authorised modules visible. This is not evidence of a complete programme.</p>:<>
   <p className="mt-2 text-xs text-muted-foreground">{p.modules} visible modules · {p.withGaps} with recorded gaps</p>
   <dl className="mt-3 grid grid-cols-2 gap-2 text-sm sm:grid-cols-3">{([['Lecturer assigned',p.allocated],['Published lessons',p.lessons],['Published resources',p.materials],['Published briefs',p.briefs],['Reviewed syllabus',p.syllabuses],['Recorded objectives',p.objectives]] as const).map(([label,n])=><div key={label} className="min-w-0 rounded-lg bg-muted/40 p-2"><dt className="text-xs text-muted-foreground">{label}</dt><dd className="font-semibold tabular-nums">{n} / {p.modules}</dd></div>)}</dl>
   </>}
   <Button type="button" variant="outline" className="mt-3 min-h-11 w-full sm:w-auto" aria-pressed={programme===p.programme.id&&filter==='gaps'&&!query} onClick={()=>{setProgramme(p.programme.id);setFilter('gaps');setQuery('');setPage(0);deliveryFilters.current?.focus();}}>Review module gaps<span className="sr-only"> for {p.programme.title}</span></Button>
  </article>)}</div>
  {!coverage.length&&<p className="text-sm text-muted-foreground">No authorised programmes returned.</p>}
 </section>
 <div className="grid gap-3 md:grid-cols-3">
 <label className="min-w-0 text-sm font-medium">Find a delivery module<Input type="search" maxLength={120} className="mt-1 min-h-11" value={query} onChange={e=>{setQuery(e.target.value);setPage(0);}}/></label>
 <label className="min-w-0 text-sm font-medium">Delivery programme<select ref={deliveryFilters} className="mt-1 block min-h-11 w-full rounded-lg border bg-background px-2" value={programme} onChange={e=>{setProgramme(e.target.value);setPage(0);}}><option value="">All visible programmes</option>{programmes.map(p=><option key={p.id} value={p.id}>{p.title}</option>)}</select></label>
 <label className="min-w-0 text-sm font-medium">Delivery priority<select className="mt-1 block min-h-11 w-full rounded-lg border bg-background px-2" value={filter} onChange={e=>{setFilter(e.target.value);setPage(0);}}>{[['all','All modules'],['gaps','Recorded content gaps'],['lessons','No published lessons'],['materials','No published resources'],['briefs','No published briefs'],['syllabus','No reviewed syllabus visible']].map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>
 </div>
 <div className="flex flex-wrap items-center justify-between gap-2"><p role="status" className="text-sm text-muted-foreground">{visible.length} of {state.rows.length} delivery modules shown</p>{(query||programme||filter!=='all')&&<Button variant="ghost" onClick={()=>{setQuery('');setProgramme('');setFilter('all');setPage(0);}}>Clear delivery filters</Button>}</div>
 {!visible.length?<p className="rounded-xl border p-4 text-sm">{state.rows.length?'No delivery modules match these filters.':'No authorised module records were returned.'}</p>:<div className="grid gap-3 lg:grid-cols-2">{visible.slice(currentPage*12,currentPage*12+12).map(row=>{
 const context='?'+new URLSearchParams({module:row.module.id});
 return <article key={row.module.id} aria-label={'Delivery: '+row.module.title} className="min-w-0 rounded-xl border p-4 [overflow-wrap:anywhere]">
 <p className="text-xs text-muted-foreground">{row.programme.title} · {row.programme.awarding_body}</p><h3 className="mt-1 font-semibold">{row.module.title}</h3>
 <dl className="mt-3 grid grid-cols-2 gap-2 text-sm">
 {([['Lessons',row.lessons],['Materials',row.materials],['Assessment briefs',row.briefs]] as const).map(([label,count])=><div key={label} className="rounded-lg bg-muted/40 p-2"><dt className="font-medium">{label}</dt><dd className="text-xs">{count.published} published · {count.draft} draft</dd></div>)}
 <div className="rounded-lg bg-muted/40 p-2"><dt className="font-medium">Syllabus evidence</dt><dd className="text-xs">{row.reviewedSyllabuses} reviewed of {row.syllabuses} visible · {row.objectives} objectives recorded</dd></div></dl>
 {row.gaps.length?<ul className="mt-3 list-disc space-y-1 pl-5 text-xs text-muted-foreground">{row.gaps.map(gap=><li key={gap}>{gap}</li>)}</ul>:<p className="mt-3 text-xs text-muted-foreground">All six evidence categories have visible records. Independent academic and learner-access checks are still required.</p>}
 <div className="mt-4 flex flex-wrap gap-2">
 {role==='lecturer'?<>
 <Button size="sm" variant="outline" asChild><Link to={'/lecturer/lessons'+context}>Build lessons</Link></Button>
 <Button size="sm" variant="outline" asChild><Link to={'/lecturer/materials'+context}>Prepare materials</Link></Button>
 <Button size="sm" variant="outline" asChild><Link to={'/lecturer/assessments'+context}>Prepare briefs</Link></Button>
 <Button size="sm" variant="outline" asChild><Link to={'/lecturer/learning-plans'+context}>Individual learning plans</Link></Button>
 <Button size="sm" variant="outline" aria-expanded={evidenceModule===row.module.id} onClick={()=>setEvidenceModule(old=>old===row.module.id?'':row.module.id)}>{evidenceModule===row.module.id?'Hide objective evidence':'Review objective practice'}</Button>
 </>:<>
 <Button size="sm" variant="outline" asChild><Link to={registryPath}>Specification &amp; rights review</Link></Button>
 {role!=='superadmin'&&<><Button size="sm" variant="outline" asChild><Link to={syllabusPath}>Syllabus planner</Link></Button><Button size="sm" variant="outline" asChild><Link to={assessmentPath}>Assessment management</Link></Button></>}
 <Button size="sm" variant="outline" asChild><Link to={'/lecturer/lessons'+context}>Open lesson workspace</Link></Button>
 </>}
 </div>
 {role==='lecturer'&&evidenceModule===row.module.id&&<ObjectivePracticeDesk key={row.module.id} moduleId={row.module.id}/>}
 </article>;})}</div>}
 {visible.length>12&&<nav aria-label="Delivery module pages" className="flex flex-wrap items-center gap-2"><Button variant="outline" disabled={currentPage===0} onClick={()=>setPage(currentPage-1)}>Previous modules</Button><span className="text-sm">Page {currentPage+1} of {last+1}</span><Button variant="outline" disabled={currentPage===last} onClick={()=>setPage(currentPage+1)}>Next modules</Button></nav>}
 </>}
 </div>;
}
