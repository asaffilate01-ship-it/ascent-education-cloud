import {useCallback,useEffect,useMemo,useRef,useState} from 'react';
import DashboardLayout from '@/components/layout/DashboardLayout';
import {useAuth} from '@/contexts/AuthContext';
import {db} from '@/lib/db';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {Textarea} from '@/components/ui/textarea';
import {toast} from 'sonner';
import {ClipboardCheck,ShieldCheck,Plus} from 'lucide-react';
import {centrePathwayFamilies,centrePathways} from '@/lib/educationCentrePathways';
import {readDeliveryRows,readDeliveryBatches} from '@/lib/learning/moduleDeliveryInventory';
import {emptySyllabusSnapshot,verifySyllabusSnapshot,syllabusWorkspaceAllowed,syllabusDraftStatus,nextSyllabusObjectivePosition,mockLocalTimestamp,exactSyllabusRecord,type SyllabusSnapshot,type SyllabusModule as Module,type SyllabusRow as Syllabus,type SyllabusObjective as Objective,type SyllabusMock as Mock} from '@/lib/learning/syllabusPlanner';
import {matchesLocalSearch} from '@/lib/localSearch';
const familyMap:Record<string,string>={
 'Pakistan school & board exams':'pakistan_board',
 'International school qualifications':'international_school',
 'Language examinations':'language',
 'Technology certifications':'tech_professional',
 'Accounting banking & finance':'finance_professional',
 'Beauty & aesthetics':'beauty','Healthcare & care':'healthcare',
 'Vocational & employment':'vocational','UK diploma progression':'uk_diploma'
};
export default function CentreSyllabusPlanner(){
 const {user,loading}=useAuth();
 return <SyllabusWorkspace key={JSON.stringify([user?.id,user?.tenantId,user?.role,user?.roles,Boolean(loading)])}/>;
}
function SyllabusWorkspace(){
 const {user,loading:authLoading}=useAuth();
 const tenant=user?.tenantId||'',userId=user?.id;
 const allowed=syllabusWorkspaceAllowed(user,Boolean(authLoading));
 const [modules,setModules]=useState<Module[]>([]);
 const [syllabuses,setSyllabuses]=useState<Syllabus[]>([]);
 const [objectives,setObjectives]=useState<Objective[]>([]);
 const [mocks,setMocks]=useState<Mock[]>([]);
 const [selected,setSelected]=useState('');
 const [family,setFamily]=useState(centrePathwayFamilies[0]);
 const [moduleId,setModuleId]=useState('');
 const [body,setBody]=useState('');
 const [exam,setExam]=useState('');
 const [subject,setSubject]=useState('');
 const [version,setVersion]=useState('');
 const [source,setSource]=useState('');
 const [grading,setGrading]=useState('board_marks');
 const [objCode,setObjCode]=useState('');
 const [objTitle,setObjTitle]=useState('');
 const [objTopic,setObjTopic]=useState('');
 const [mockTitle,setMockTitle]=useState('');
 const [mockStart,setMockStart]=useState('');
 const [mockDuration,setMockDuration]=useState(90);
 const [busy,setBusy]=useState(false),[uncertain,setUncertain]=useState(false),[notice,setNotice]=useState('');
 const [search,setSearch]=useState(''),[filter,setFilter]=useState('all'),[page,setPage]=useState(0),[practical,setPractical]=useState(false);
 const alive=useRef(true),lock=useRef(false),generation=useRef(0),ready=useRef(false);
 const pendingReceipt=useRef<{verify:(snapshot:SyllabusSnapshot)=>boolean;message:string;clear?:()=>void}|null>(null);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;generation.current++;};},[]);
 const [loading,setLoading]=useState(true);
 const [error,setError]=useState('');
 const reload=useCallback(async():Promise<SyllabusSnapshot|null>=>{
  const token=++generation.current,current=()=>alive.current&&token===generation.current;
  ready.current=false;setLoading(true);setError('');
  if(!allowed||!tenant||!userId){setLoading(false);return null;}
  try{
   const [m,s]=await Promise.all([
    readDeliveryRows<Module>(()=>db.from('modules').select('id,title,programme_id,tenant_id').eq('tenant_id',tenant),current),
    readDeliveryRows<Syllabus>(()=>db.from('unipathway_exam_syllabuses').select('id,tenant_id,module_id,family,awarding_body,examination,subject,qualification_level,specification_version,specification_source,grading_model,course_delivery_status,authorisation_status,official_exam_registration_enabled,created_by,curriculum_reviewed_by,curriculum_reviewed_at').eq('tenant_id',tenant),current),
   ]);
   verifySyllabusSnapshot({modules:m,syllabuses:s,objectives:[],mocks:[]},tenant);
   const ids=s.map(row=>row.id);
   const [o,q]=await Promise.all([
    readDeliveryBatches<Objective>(ids,group=>db.from('unipathway_syllabus_objectives').select('id,tenant_id,syllabus_id,objective_code,objective_text,topic,display_order,requires_supervised_practical').eq('tenant_id',tenant).in('syllabus_id',group),current),
    readDeliveryBatches<Mock>(ids,group=>db.from('unipathway_mock_exam_events').select('id,tenant_id,syllabus_id,title,status,starts_at,duration_minutes,created_by,approved_by,published_at').eq('tenant_id',tenant).in('syllabus_id',group),current),
   ]);
   const snapshot=verifySyllabusSnapshot({modules:m,syllabuses:s,objectives:o,mocks:q},tenant);
   if(!current())return null;
   setModules(snapshot.modules);setSyllabuses(snapshot.syllabuses);setObjectives(snapshot.objectives);setMocks(snapshot.mocks);
   setSelected(old=>snapshot.syllabuses.some(row=>row.id===old)?old:'');
   ready.current=true;return snapshot;
  }catch{
   if(current()){const blank=emptySyllabusSnapshot();setModules(blank.modules);setSyllabuses(blank.syllabuses);setObjectives(blank.objectives);setMocks(blank.mocks);setError('The complete centre curriculum could not be verified. Refresh records before continuing.');}
   return null;
  }finally{if(current())setLoading(false);}
 },[allowed,tenant,userId]);
 useEffect(()=>{void reload();},[reload]);
 const choices=useMemo(()=>centrePathways.filter(p=>familyMap[p.family]===familyMap[family]),[family]);
 const canWrite=()=>allowed&&alive.current&&ready.current&&!lock.current&&!uncertain;
 const refresh=async()=>{
  if(lock.current||loading||!allowed)return;
  const snapshot=await reload();
  if(snapshot&&alive.current){
   const pending=pendingReceipt.current;
   if(pending){
    if(pending.verify(snapshot)){pendingReceipt.current=null;pending.clear?.();setUncertain(false);setNotice(pending.message);toast.success(pending.message);}
    else {setUncertain(true);setNotice('The previous action still cannot be confirmed from the stored records. Do not repeat it blindly. Review the action with academic management before dismissing this warning.');}
   }else{setUncertain(false);setNotice('Curriculum records refreshed.');}
  }
 };
 async function write(operation:()=>PromiseLike<{data?:unknown;error?:unknown}>,verify:(snapshot:SyllabusSnapshot)=>boolean,message:string,clear?:()=>void){
  if(!canWrite())return;
  lock.current=true;setBusy(true);setNotice('');pendingReceipt.current={verify,message,clear};
  try{
   const result=await operation();if(!alive.current)return;
   if(!result||result.error!==null)throw Error('Unconfirmed action');
   const snapshot=await reload();if(!alive.current)return;
   if(!snapshot||!verify(snapshot))throw Error('Stored outcome not verified');
   pendingReceipt.current=null;clear?.();setUncertain(false);setNotice(message);toast.success(message);
  }catch{if(alive.current){setUncertain(true);setNotice('The action could not be confirmed. Your entries are retained. Refresh and inspect the recorded syllabus or mock before trying again.');toast.error('Curriculum action could not be verified');}}
  finally{lock.current=false;if(alive.current)setBusy(false);}
 }
 const dismissUnconfirmed=()=>{
  if(lock.current||loading||!ready.current||!uncertain)return;
  if(!window.confirm('Only dismiss after checking the stored records with academic management. This does not confirm the previous action failed. Do not submit a duplicate. Continue?'))return;
  pendingReceipt.current=null;setUncertain(false);setNotice('Unconfirmed action warning dismissed by the operator. No further write has been made.');
 };
 const valid=(value:string,min:number,max:number)=>value.trim().length>=min&&value.trim().length<=max;
 const create=async()=>{
  if(!canWrite())return;
  if(!modules.some(m=>m.id===moduleId)||!familyMap[family]||!valid(body,2,160)||!valid(exam,2,160)||!valid(subject,2,160)||!valid(version,2,120)||!valid(source,5,1000)){
   toast.error('Select a verified module and provide valid authority, exam, subject, version and source details.');return;
  }
  if((objCode||objTitle||objTopic||mockTitle||mockStart||practical)&&!window.confirm('Creating this syllabus opens its record. Discard unsent entries for the previous syllabus?'))return;
  const record={id:crypto.randomUUID(),tenant_id:tenant,module_id:moduleId,created_by:userId,family:familyMap[family],awarding_body:body.trim(),examination:exam.trim(),subject:subject.trim(),specification_version:version.trim(),specification_source:source.trim(),grading_model:grading,course_delivery_status:'planned',authorisation_status:'unverified',official_exam_registration_enabled:false};
  await write(()=>db.from('unipathway_exam_syllabuses').insert({...record,exam_delivery:'external'}),snapshot=>exactSyllabusRecord(snapshot.syllabuses,record),'Syllabus draft verified. This is not an awarding-body approval.',()=>{setSelected(record.id);setBody('');setExam('');setSubject('');setVersion('');setSource('');setObjCode('');setObjTitle('');setObjTopic('');setPractical(false);setMockTitle('');setMockStart('');setMockDuration(90);});
 };
 const addObjective=async(s:Syllabus)=>{
  if(!canWrite()||!syllabuses.some(row=>row.id===s.id&&syllabusDraftStatus(row.course_delivery_status)))return;
  if(!valid(objCode,1,40)||!valid(objTitle,15,2000)||!valid(objTopic,2,120)){toast.error('Add valid objective code, detailed outcome and topic.');return;}
  if(objectives.some(o=>o.syllabus_id===s.id&&o.objective_code===objCode.trim())){toast.error('This objective code is already recorded.');return;}
  const next=nextSyllabusObjectivePosition(objectives,s.id);
  if(next===null){toast.error('This syllabus has reached its recorded objective position limit.');return;}
  const record={id:crypto.randomUUID(),syllabus_id:s.id,tenant_id:tenant,objective_code:objCode.trim(),objective_text:objTitle.trim(),topic:objTopic.trim(),display_order:next,requires_supervised_practical:practical};
  await write(()=>db.from('unipathway_syllabus_objectives').insert(record),snapshot=>exactSyllabusRecord(snapshot.objectives,record),'Learning outcome verified.',()=>{setObjCode('');setObjTitle('');setObjTopic('');setPractical(false);});
 };
 const approve=async(s:Syllabus)=>{
  if(!canWrite()||!syllabuses.some(row=>row.id===s.id&&syllabusDraftStatus(row.course_delivery_status)&&!!row.module_id)||objectives.filter(o=>o.syllabus_id===s.id).length<2)return;
  if(!window.confirm('Approve this syllabus for UniPathway teaching only? This will not authorise official examination entries or qualification awards.'))return;
  await write(()=>db.rpc('approve_unipathway_teaching_syllabus',{p_syllabus:s.id}),snapshot=>snapshot.syllabuses.some(row=>row.id===s.id&&row.course_delivery_status==='approved_for_tuition'&&row.curriculum_reviewed_by===userId&&row.authorisation_status===s.authorisation_status&&row.official_exam_registration_enabled===s.official_exam_registration_enabled),'Local teaching approval verified. No external examination authority granted.');
 };
 const createMock=async(s:Syllabus)=>{
  if(!canWrite()||!syllabuses.some(row=>row.id===s.id&&['planned','readiness_review','approved_for_tuition'].includes(row.course_delivery_status)))return;
  if(!valid(mockTitle,5,180)||!Number.isSafeInteger(mockDuration)||mockDuration<15||mockDuration>360){toast.error('Enter a valid mock title and duration of 15–360 minutes.');return;}
  let starts:string|null;try{starts=mockLocalTimestamp(mockStart);}catch{toast.error('Choose a valid device-local mock date and time.');return;}
  const record={id:crypto.randomUUID(),tenant_id:tenant,syllabus_id:s.id,title:mockTitle.trim(),created_by:userId,duration_minutes:mockDuration,starts_at:starts,status:'draft'};
  await write(()=>db.from('unipathway_mock_exam_events').insert(record),snapshot=>exactSyllabusRecord(snapshot.mocks,record),'Internal mock draft verified.',()=>{setMockTitle('');setMockStart('');});
 };
 const publishMock=async(id:string)=>{
  const mock=mocks.find(m=>m.id===id&&m.status==='draft');
  if(!canWrite()||!mock||!syllabuses.some(row=>row.id===mock.syllabus_id&&row.course_delivery_status==='approved_for_tuition'))return;
  if(!window.confirm('Publish this internal mock only? It does not register learners for an external examination.'))return;
  await write(()=>db.rpc('publish_unipathway_mock',{p_mock:id}),snapshot=>snapshot.mocks.some(row=>row.id===id&&row.syllabus_id===mock.syllabus_id&&row.status==='published'&&row.approved_by===userId),'Internal mock publication verified.');
 };
 const visible=syllabuses.filter(s=>(filter==='all'||s.course_delivery_status===filter)&&matchesLocalSearch([s.subject,s.examination,s.awarding_body,s.specification_version,modules.find(m=>m.id===s.module_id)?.title].filter(Boolean).join(' '),search));
 const lastPage=Math.max(0,Math.ceil(visible.length/20)-1),currentPage=Math.min(page,lastPage);
 const select=(id:string)=>{
  if(lock.current||uncertain||id===selected)return;
  if((objCode||objTitle||objTopic||mockTitle||mockStart||practical)&&!window.confirm('Discard unsent objective and mock entries and open another syllabus?'))return;
  setObjCode('');setObjTitle('');setObjTopic('');setPractical(false);setMockTitle('');setMockStart('');setMockDuration(90);setSelected(id);
 };
 if(!allowed)return <DashboardLayout title="Curriculum & Examination Readiness"><p role={authLoading?'status':'alert'}>{authLoading?'Checking academic access…':'An active academic management role and verified centre assignment are required. No default centre is assumed.'}</p></DashboardLayout>;
 const selectedSyllabus=syllabuses.find(s=>s.id===selected)||null;
 return <DashboardLayout title="Curriculum & Examination Readiness" subtitle="Map each board, qualification, syllabus version and exam-specific learning outcomes">
  <section className="mb-5 rounded-xl border bg-primary/5 p-4">
   <h2 className="flex items-center gap-2 font-semibold"><ShieldCheck className="size-5"/>Teaching readiness is not examination authorisation</h2>
   <p className="mt-2 text-sm text-muted-foreground">Plan school examinations, language courses, professional certifications, practical qualifications and regulated diplomas separately. Record their current official syllabus versions and evidence sources. Management may approve UniPathway teaching and internal mock exams, never claim external exam registrations or awarding-body accreditation from this page.</p>
  </section>
  <div className="mb-4 flex flex-wrap items-center gap-3"><Button variant="outline" disabled={busy||loading} onClick={()=>void refresh()}>Refresh curriculum records</Button>{notice&&<p role={uncertain?'alert':'status'} className="text-sm">{notice}</p>}{uncertain&&!loading&&!error&&<Button variant="outline" disabled={busy} onClick={dismissUnconfirmed}>Dismiss after reviewing records</Button>}</div>
  {loading&&<p role="status">Loading curriculum mappings…</p>}
  {error&&<p role="alert" className="rounded-xl border border-destructive p-4">{error} Verify the current backend and role permissions.</p>}
  {!loading&&!error&&<fieldset disabled={busy||uncertain} className="min-w-0 space-y-7">
   <section className="min-w-0 rounded-xl border bg-card p-3 sm:p-5 [overflow-wrap:anywhere]"><h2 className="flex items-center gap-2 font-semibold"><Plus className="size-5"/>Register a syllabus draft</h2>
    <div className="mt-3 grid gap-3 md:grid-cols-2">
     <label className="text-sm font-medium">Department<select value={family} onChange={e=>setFamily(e.target.value as typeof family)} className="mt-1 w-full rounded-md border bg-background p-2">{centrePathwayFamilies.map(f=><option key={f}>{f}</option>)}</select></label>
     <label className="text-sm font-medium">LMS teaching module<select value={moduleId} onChange={e=>setModuleId(e.target.value)} className="mt-1 w-full rounded-md border bg-background p-2"><option value="">Choose module</option>{modules.map(m=><option key={m.id} value={m.id}>{m.title}</option>)}</select></label>
     <label className="text-sm font-medium">Exam board / awarding body<Input className="mt-1" maxLength={160} value={body} onChange={e=>setBody(e.target.value)} placeholder="e.g. FBISE, Cambridge International, relevant provider"/></label>
     <label className="text-sm font-medium">Exam / qualification name<Input className="mt-1" maxLength={160} value={exam} onChange={e=>setExam(e.target.value)} placeholder="e.g. HSSC Part I"/></label>
     <label className="text-sm font-medium">Subject<Input className="mt-1" maxLength={160} value={subject} onChange={e=>setSubject(e.target.value)} placeholder="e.g. Physics"/></label>
     <label className="text-sm font-medium">Specification version / academic year<Input className="mt-1" maxLength={120} value={version} onChange={e=>setVersion(e.target.value)} placeholder="Board-published syllabus identifier"/></label>
     <label className="text-sm font-medium">Grading approach<select className="mt-1 w-full rounded-md border bg-background p-2" value={grading} onChange={e=>setGrading(e.target.value)}>{[
      ['board_marks','Pakistan board marks'],['cambridge_grade','Cambridge grading'],['cefr_skill_band','CEFR / language skills'],['professional_pass','Professional certification pass/refer'],['competency','Competency evidence'],['weighted_rubric','Weighted assessment'],['awarding_body_specific','External awarding-body scheme']
     ].map(([id,text])=><option key={id} value={id}>{text}</option>)}</select></label>
     <label className="text-sm font-medium md:col-span-2">Official source, specification title or stable reference<Input className="mt-1" maxLength={1000} value={source} onChange={e=>setSource(e.target.value)} placeholder="Official syllabus reference and revision date"/></label>
    </div>
    <Button className="mt-3" onClick={create} disabled={busy||!moduleId}>Create draft</Button>
    <p className="mt-2 text-xs text-muted-foreground">Examples within this department: {choices.slice(0,3).map(p=>p.title).join(' · ')}. All records start unverified.</p>
   </section>
   <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
    <section className="min-w-0 rounded-xl border bg-card p-3 sm:p-5 [overflow-wrap:anywhere]"><h2 className="font-semibold">Curriculum routes ({syllabuses.length})</h2>
     <div className="mt-3 space-y-3"><label className="block text-sm font-medium">Find syllabus<Input type="search" maxLength={120} value={search} onChange={e=>{setSearch(e.target.value);setPage(0);}}/></label><label className="block text-sm font-medium">Curriculum status<select className="mt-1 block min-h-11 w-full rounded-md border bg-background p-2" value={filter} onChange={e=>{setFilter(e.target.value);setPage(0);}}><option value="all">All statuses</option>{['planned','readiness_review','approved_for_tuition','suspended','retired'].map(status=><option key={status} value={status}>{status.replace(/_/g,' ')}</option>)}</select></label><p role="status" className="text-xs text-muted-foreground">{visible.length} of {syllabuses.length} curriculum routes match.</p></div>
     <div className="mt-3 space-y-2">{visible.slice(currentPage*20,currentPage*20+20).map(s=><button key={s.id} className={`w-full rounded-lg border p-3 text-left text-sm ${selected===s.id?'border-primary bg-primary/5':''}`} aria-pressed={selected===s.id} onClick={()=>select(s.id)}>
       <p className="font-semibold">{s.subject} · {s.examination}</p><p className="mt-1 text-xs text-muted-foreground">{s.awarding_body} · {s.specification_version} · {s.course_delivery_status.replace(/_/g,' ')}</p>
      </button>)}</div>
     {visible.length>20&&<nav aria-label="Curriculum pages" className="mt-3 flex flex-wrap items-center gap-2"><Button variant="outline" disabled={currentPage===0} onClick={()=>setPage(currentPage-1)}>Previous syllabuses</Button><span className="text-sm">Page {currentPage+1} of {lastPage+1}</span><Button variant="outline" disabled={currentPage===lastPage} onClick={()=>setPage(currentPage+1)}>Next syllabuses</Button></nav>}
     {syllabuses.length>0&&!visible.length&&<p className="mt-3 text-sm">No syllabus matches the filters.</p>}
     {!syllabuses.length&&<p className="mt-3 text-sm text-muted-foreground">No syllabus records. Begin by selecting an assigned programme module above.</p>}
    </section>
    <section className="min-w-0 rounded-xl border bg-card p-3 sm:p-5 [overflow-wrap:anywhere]">
     {!selectedSyllabus?<div className="p-4 text-sm text-muted-foreground">Select a syllabus to map objectives, plan internal mocks and review teaching readiness.</div>:<>
      <h2 className="font-semibold">{selectedSyllabus.subject} — {selectedSyllabus.awarding_body}</h2>
      <p className="mt-2 text-sm text-muted-foreground">{selectedSyllabus.specification_source}</p>
      <p className="mt-2 text-xs font-semibold">External examination authority: {selectedSyllabus.authorisation_status} · Exam registration: {selectedSyllabus.official_exam_registration_enabled?'External authorisation flag recorded; verify separately':'Not available through this portal'}</p>
      <h3 className="mt-5 font-semibold">Learning outcomes ({objectives.filter(o=>o.syllabus_id===selectedSyllabus.id).length})</h3>
      <div className="mt-2 space-y-2">{objectives.filter(o=>o.syllabus_id===selectedSyllabus.id).map(o=><article key={o.id} className="rounded-lg border p-3 text-sm"><strong>{o.objective_code}: {o.topic}</strong><p className="mt-1">{o.objective_text}</p>{o.requires_supervised_practical&&<p className="mt-1 text-xs font-medium">Supervised practical evidence required</p>}</article>)}</div>
      {syllabusDraftStatus(selectedSyllabus.course_delivery_status)&&<div className="mt-4 grid gap-2">
       <Input aria-label="Objective code" placeholder="LO1" value={objCode} onChange={e=>setObjCode(e.target.value)} maxLength={40}/>
       <Input aria-label="Topic" placeholder="Topic / paper unit" value={objTopic} onChange={e=>setObjTopic(e.target.value)} maxLength={120}/>
       <Textarea aria-label="Learning outcome" placeholder="What learners must demonstrate" value={objTitle} onChange={e=>setObjTitle(e.target.value)} maxLength={2000} rows={2}/>
       <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={practical} onChange={e=>setPractical(e.target.checked)}/>Requires supervised practical evidence</label><Button size="sm" variant="outline" disabled={busy} onClick={()=>addObjective(selectedSyllabus)}>Add learning outcome</Button>
      </div>}
      {syllabusDraftStatus(selectedSyllabus.course_delivery_status)&&<Button className="mt-3" disabled={busy||!selectedSyllabus.module_id||objectives.filter(o=>o.syllabus_id===selectedSyllabus.id).length<2} onClick={()=>approve(selectedSyllabus)}><ClipboardCheck className="mr-1 size-4"/>Academic approval for teaching</Button>}
      <h3 className="mt-6 font-semibold">Internal mock exam timetable</h3>
      <div className="mt-2 space-y-2">{mocks.filter(m=>m.syllabus_id===selectedSyllabus.id).map(m=><div key={m.id} className="flex items-center justify-between gap-2 rounded-lg border p-3 text-sm"><div><strong>{m.title}</strong><p className="text-xs text-muted-foreground">{m.status} · {m.starts_at?new Date(m.starts_at).toLocaleString():'Unscheduled'}</p></div>{m.status==='draft'&&<Button size="sm" variant="outline" disabled={busy||selectedSyllabus.course_delivery_status!=='approved_for_tuition'} onClick={()=>publishMock(m.id)}>Approve mock</Button>}</div>)}</div>
      {['planned','readiness_review','approved_for_tuition'].includes(selectedSyllabus.course_delivery_status)&&<div className="mt-3 grid gap-2">
       <Input aria-label="Mock exam title" placeholder="Mock Paper 1" maxLength={180} value={mockTitle} onChange={e=>setMockTitle(e.target.value)}/>
       <Input aria-label="Mock date and time (device local time)" type="datetime-local" value={mockStart} onChange={e=>setMockStart(e.target.value)}/>
       <label className="text-sm">Duration (minutes)<Input type="number" min={15} max={360} value={mockDuration} onChange={e=>setMockDuration(Number(e.target.value))}/></label>
       <Button size="sm" disabled={busy} variant="outline" onClick={()=>createMock(selectedSyllabus)}>Create internal mock draft</Button>
      </div>}
     </>}
    </section>
   </div>
  </fieldset>}
 </DashboardLayout>;
}
