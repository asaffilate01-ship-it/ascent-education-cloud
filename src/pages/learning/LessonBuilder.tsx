import {useState,useEffect,useRef} from 'react';
import {Link,useSearchParams} from 'react-router-dom';
import {useQuery,useQueryClient} from '@tanstack/react-query';
import DashboardLayout from '@/components/layout/DashboardLayout';
import ModuleJourney from '@/components/assessment/ModuleJourney';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {Textarea} from '@/components/ui/textarea';
import {useAuth} from '@/contexts/AuthContext';
import {db} from '@/lib/db';
import {lessonUrl,type Lesson} from '@/lib/structuredLessons';
import ReviewedObjectivePicker from '@/components/learning/ReviewedObjectivePicker';
import CourseStarterPicker from '@/components/learning/CourseStarterPicker';
import JanuaryWorksheetLibrary from '@/components/learning/JanuaryWorksheetLibrary';
import {januaryReviewProblem,packReferenceLines} from '@/lib/learning/januaryTeachingPack';
import {verifyJanuaryReviewBoundary,publishJanuaryReviewedDraft} from '@/lib/learning/januaryReviewBoundary';
import {confirmJanuaryModule} from '@/lib/learning/januaryModuleQueries';
import {confirmReviewedObjective} from '@/lib/learning/reviewedObjectiveQueries';
import {sharedLessonDraft,objectiveSource,lessonPreparationMarker,type TeachingObjective} from '@/lib/learning/sharedTeachingObjectives';
import {canUseActiveRole} from '@/lib/roleMembership';
export const lessonForm=(l:Lesson)=>({title:l.title,body:l.body,position:l.position,video_url:l.video_url||'',transcript:l.transcript,resource_url:l.resource_url||'',status:l.status});
type StudioSelection={id:string;title:string;revision:number;packId:string};
type StudioReceipt={lesson_id:string;source_id:string;source_revision:number;pack_id:string;initial_revision:number;imported_at:string};
function confirmedStudioReceipt(raw:unknown,lessonId:string):StudioReceipt|null {
 if(raw===null)return null;
 const r=raw as Partial<StudioReceipt>|undefined;
 if(!r||r.lesson_id!==lessonId||typeof r.source_id!=='string'||!r.source_id||typeof r.source_revision!=='number'||!Number.isSafeInteger(r.source_revision)||r.source_revision<1||typeof r.pack_id!=='string'||!r.pack_id||r.initial_revision!==1||typeof r.imported_at!=='string'||!Number.isFinite(Date.parse(r.imported_at)))throw Error('Creator handover receipt could not be verified.');
 return r as StudioReceipt;
}
const empty={title:'',body:'',position:1,video_url:'',transcript:'',resource_url:'',status:'draft' as Lesson['status']};
export default function LessonBuilder(){const {user,loading}=useAuth();const [params]=useSearchParams();return <LessonEditor key={JSON.stringify([user?.id,user?.tenantId,user?.role,user?.roles,Boolean(loading),params.get('module'),params.get('lesson'),params.get('objective')])}/>;}
function LessonEditor(){
 const {user,loading:authLoading}=useAuth();const [params]=useSearchParams();const module=params.get('module')||'';
 const allowed=!authLoading&&!!user?.id&&!!user.tenantId&&canUseActiveRole(user,['lecturer','programme_leader','centre_director','superadmin']);
 const [editing,setEditing]=useState<Lesson|null>(null),[form,setForm]=useState(empty),[message,setMessage]=useState(''),[busy,setBusy]=useState(false),[preview,setPreview]=useState(false);
 const [reviewNote,setReviewNote]=useState('');
 const [studioItems,setStudioItems]=useState<{id:string;title:string;revision:number}[]|null>(null),[studioImport,setStudioImport]=useState<StudioSelection|null>(null),[receiptRequested,setReceiptRequested]=useState<string|null>(null);
 const [source,setSource]=useState<TeachingObjective|null>(null),[uncertain,setUncertain]=useState(false);
 const alive=useRef(true),writeLock=useRef(false),preparedPack=useRef<string|null>(null);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
 const [historyLimit,setHistoryLimit]=useState(20),[copySearch,setCopySearch]=useState('');
 const cache=useQueryClient(),key=['lesson-builder',user?.id,user?.tenantId,module,user?.role,user?.roles];
 const lessons=useQuery({queryKey:key,enabled:allowed&&!!module,queryFn:async()=>{
  const r=await db.from('unipathway_lessons').select('*').eq('tenant_id',user!.tenantId).eq('module_id',module).order('position').order('id');if(r.error)throw r.error;return r.data as Lesson[];
 }});
 const history=useQuery({queryKey:['lesson-history',user?.id,user?.tenantId,user?.role,editing?.id,editing?.revision,historyLimit],enabled:allowed&&!!editing,queryFn:async()=>{
  const r=await db.from('unipathway_lesson_revisions').select('revision,snapshot,created_at').eq('tenant_id',user!.tenantId).eq('module_id',module).eq('lesson_id',editing!.id).order('revision',{ascending:false}).limit(historyLimit);if(r.error)throw r.error;return r.data as {revision:number;snapshot:Lesson;created_at:string}[];
 }});
 const receipt=useQuery({queryKey:['creator-handover-receipt',user?.id,user?.tenantId,user?.role,user?.roles,module,editing?.id],enabled:allowed&&!!editing&&!!module&&receiptRequested===editing?.id,queryFn:async()=>{
  const r=await db.rpc('uni_course_studio_handover_receipt',{p_tenant:user!.tenantId,p_module:module,p_lesson:editing!.id});
  if(r.error)throw Error('Creator handover receipt could not be verified.');
  return confirmedStudioReceipt(r.data,editing!.id);
 }});
 const reusable=useQuery({queryKey:['reusable-lessons',user?.id,user?.tenantId,user?.role,copySearch],enabled:allowed&&!!module&&copySearch.trim().length>=2,queryFn:async()=>{
  const search=copySearch.replace(/[%_\\]/g,'').slice(0,80);
  const r=await db.from('unipathway_lessons').select('*').eq('tenant_id',user!.tenantId).eq('status','published').ilike('title',`%${search}%`).order('title').limit(30);if(r.error)throw r.error;return r.data as Lesson[];
 }});
 const opened=useRef(false);
 useEffect(()=>{
  const target=params.get('lesson');
  if(!target||!lessons.data||opened.current)return;
  opened.current=true;
  const match=lessons.data.find(l=>l.id===target);
  if(match){setReviewNote('');preparedPack.current=null;setEditing(match);setForm(lessonForm(match));setPreview(true);}
  else setMessage('The selected lesson is no longer available to your account. Choose another lesson from this module.');
 },[lessons.data,params]);
 function choose(l:Lesson|null){if(writeLock.current)return;if(uncertain&&!window.confirm('Leave the unconfirmed editor and open another lesson? Refresh the stored records first if you need to recover this save.'))return;setReviewNote('');preparedPack.current=null;setStudioImport(null);setStudioItems(null);setReceiptRequested(null);setSource(null);setUncertain(false);setEditing(l);setForm(l?lessonForm(l):{...empty,position:Math.max(0,...(lessons.data||[]).map(x=>x.position))+1});setMessage('');setPreview(false);}
 function prepareGroup(entry:TeachingObjective){
  if(!allowed||writeLock.current||uncertain||lessons.isLoading||lessons.isFetching||lessons.isError)return;
  if((editing||form.title.trim()||form.body.trim())&&!window.confirm('Prepare a new group lesson draft? This replaces the current editor contents, not the saved lesson.'))return;
  const draft=sharedLessonDraft(entry);
  setReviewNote('');preparedPack.current=null;setStudioImport(null);setStudioItems(null);setSource(entry);setEditing(null);setForm({...empty,...draft,position:Math.max(0,...(lessons.data||[]).map(x=>x.position))+1});setPreview(false);
  setMessage('Group lesson template prepared. Write the actual teaching content before publication.');
 }
 function prepareStarter(draft:{title:string;body:string}){
  if(!allowed||!module||writeLock.current||uncertain||lessons.isLoading||lessons.isFetching||lessons.isError)return;
  const refs=packReferenceLines(draft.body);
  if(!draft.body.includes(lessonPreparationMarker)||refs.length!==1)return;
  if((lessons.data||[]).some(l=>l.tenant_id===user?.tenantId&&l.module_id===module&&l.status!=='archived'&&packReferenceLines(l.body).includes(refs[0]))){setMessage('This pack reference is already recorded in this module. Open the existing lesson for review instead.');return;}
  if((editing||form.title.trim()||form.body.trim())&&!window.confirm('Replace the current editor with a new starter draft? Saved lessons will not be changed.'))return;
  setReviewNote('');preparedPack.current=refs[0];setStudioImport(null);setStudioItems(null);setSource(null);setEditing(null);setForm({...empty,...draft,position:Math.max(0,...(lessons.data||[]).map(x=>x.position))+1});setPreview(true);
  setMessage('Original starter prepared in the editor. Review it for this module and save as a draft. Save a draft to a verified destination first. Publication requires tutor review of the exact saved content.');
 }
 async function studioHandover(item?:{id:string;title:string;revision:number}){
  if(!allowed||user?.role!=='lecturer'||!user.tenantId||!module||writeLock.current||uncertain||lessons.isLoading||lessons.isFetching||lessons.isError)return;
  const packId=preparedPack.current;
  if(editing||!packId||!form.body.includes(lessonPreparationMarker)||packReferenceLines(form.body).length!==1||packReferenceLines(form.body)[0]!==packId){setMessage('Choose a new January starter for this module first. Existing lessons will not be replaced.');return;}
  if(item&&!window.confirm('Load approved creator version '+item.revision+' into this January draft editor? Unsaved starter edits will be replaced. Nothing will be saved or published.'))return;
  writeLock.current=true;setBusy(true);setMessage('');
  try{
   await confirmJanuaryModule(user,module,packId,()=>alive.current);
   if(!alive.current)return;
   await verifyJanuaryReviewBoundary(user.tenantId,module,false);
   if(!alive.current)return;
   const {data,error}=await db.rpc('uni_course_studio',{p_role:'lecturer',p_action:item?'handover_read':'handover_list',p_module:module,...(item?{p_id:item.id,p_revision:item.revision}:{})});
   if(!alive.current)return;
   if(error||!data)throw Error('Approved studio handover is unavailable. Check the assigned module and installed review boundary.');
   if(!item){
    if(!Array.isArray(data.items)||data.items.some((x:{id?:unknown;title?:unknown;revision?:unknown})=>typeof x.id!=='string'||typeof x.title!=='string'||typeof x.revision!=='number'||!Number.isSafeInteger(x.revision)))throw Error('Unverified handover list.');
    setStudioItems(data.items);setMessage(data.items.length?'Select an approved version.':'No approved creator materials in this module.');return;
   }
   if(data.id!==item.id||data.module_id!==module||data.revision!==item.revision||data.stage!=='Approved'||typeof data.title!=='string'||typeof data.body!=='string'||!data.title.trim()||!data.body.trim()||data.body.includes(lessonPreparationMarker)||packReferenceLines(data.body).length)throw Error('Approved material changed or includes a reserved January reference. Reopen the verified list.');
   const body=lessonPreparationMarker+'\nJanuary teaching pack reference: '+packId+'\n\n'+data.body;
   if(body.length>100000||data.title.length>200)throw Error('Approved material exceeds the lesson editor limits.');
   setForm({...empty,title:data.title,body,position:Math.max(0,...(lessons.data||[]).map(x=>x.position))+1});
   setEditing(null);setSource(null);setReviewNote('');setStudioItems(null);setStudioImport({id:item.id,title:data.title,revision:item.revision,packId});setPreview(false);
   setMessage('Approved text loaded into an unpublished editor. Save the exact approved source first to record its private receipt. Then adapt the saved draft for teaching review.');
  }catch(e){if(alive.current){setStudioItems(null);setMessage(e instanceof Error?e.message:'Handover unavailable. Nothing was saved.');}}
  finally{writeLock.current=false;if(alive.current)setBusy(false);}
 }
 async function save(status:Lesson['status']){
  if(!allowed||!user?.tenantId||!module||writeLock.current||uncertain||lessons.isLoading||lessons.isFetching||lessons.isError)return;
  writeLock.current=true;setBusy(true);setMessage('');
  let dispatched=false;
  try{
   if(!form.title.trim()||form.title.trim().length>200||!Number.isSafeInteger(form.position)||form.position<1||form.body.length>100000)throw Error('Give this lesson a valid title, order and content length.');
   const packReviewProblem=januaryReviewProblem(form.body,editing?.body,status==='published',preparedPack.current);
   if(packReviewProblem)throw Error(packReviewProblem);
   if(status==='published'&&(form.body.includes(lessonPreparationMarker)||form.body.trim().length<20||(form.video_url&&form.transcript.trim().length<20)))throw Error('Complete the tutor preparation prompts, remove the preparation marker and add actual lesson instructions and any required transcript before publishing.');
   if(source){
    if(!form.body.includes(objectiveSource(source)))throw Error('Keep the reviewed curriculum reference in the lesson text, or prepare a separate manual lesson.');
    await confirmReviewedObjective(user,module,source,()=>alive.current);
    if(!alive.current)return;
   }
   const packId=packReferenceLines(form.body)[0];
   if(studioImport&&(editing||status!=='draft'||packId!==studioImport.packId||form.title!==studioImport.title||form.video_url||form.transcript||form.resource_url))throw Error('Save the exact approved source as a new draft first; teaching edits belong in a subsequent revision.');
   if(packId&&status!=='archived'){
    if((lessons.data||[]).some(l=>l.id!==editing?.id&&l.status!=='archived'&&packReferenceLines(l.body).includes(packId)))throw Error('This pack reference already exists in the module. Review the existing lesson instead of creating a duplicate.');
    const destination=await confirmJanuaryModule(user,module,packId,()=>alive.current);
    if(!alive.current)return;
    await verifyJanuaryReviewBoundary(user.tenantId,module,status==='published');
    if(!alive.current)return;
    const name=destination.programme.title+' / '+destination.module.title;
    if(status==='published'){
     const previous=editing?lessonForm(editing):null;
     if(user.role!=='lecturer'||editing?.status!=='draft'||reviewNote.trim().length<20||reviewNote.trim().length>500)throw Error('The assigned tutor must review a saved draft and record a 20–500 character review note.');
     if(!previous||(['title','body','position','video_url','transcript','resource_url'] as const).some(k=>previous[k]!==form[k]))throw Error('Save the exact reviewed content as a draft before publication.');
     if(!window.confirm('Confirm tutor review of the saved revision for '+name+': check learning objective, answers, source evidence, rights, accessibility, safety and learner-visible formative feedback. This is not external approval.'))return;
    }else if(!window.confirm('Save an unpublished tutor-review draft to '+name+'? Confirm the proposed objective suits this actual module. No syllabus alignment or accreditation is inferred.'))return;
   }
   if(status==='published'&&form.body.includes('Shared curriculum reference:')&&!window.confirm('Confirm that the lesson contains subject-specific teaching content, resources and success criteria, and that all preparation prompts and source evidence have been reviewed.'))return;
   const fields={title:studioImport?form.title:form.title.trim(),body:form.body,position:form.position,video_url:lessonUrl(form.video_url),transcript:form.transcript,resource_url:lessonUrl(form.resource_url),status};
   const id=editing?.id||crypto.randomUUID(),revision=editing?editing.revision+1:1;
   dispatched=true;
   const r=studioImport
    ?await db.rpc('uni_course_studio_save_handover',{p_tenant:user.tenantId,p_module:module,p_lesson:id,p_source:studioImport.id,p_revision:studioImport.revision,p_pack:studioImport.packId,p_position:form.position})
    :packId&&status==='published'&&editing
    ?await publishJanuaryReviewedDraft(user.tenantId,module,editing,reviewNote)
    :await (editing?db.from('unipathway_lessons').update(fields).eq('id',editing.id).eq('tenant_id',user.tenantId).eq('module_id',module).eq('revision',editing.revision):db.from('unipathway_lessons').insert({...fields,id,module_id:module,tenant_id:user.tenantId})).select('*').single();
   if(!alive.current)return;
   const row=studioImport?r.data?.lesson:r.data;
   let savedReceipt:StudioReceipt|null=null;
   if(studioImport&&!r.error){
    savedReceipt=confirmedStudioReceipt(r.data?.receipt,id);
    if(!savedReceipt||savedReceipt.source_id!==studioImport.id||savedReceipt.source_revision!==studioImport.revision||savedReceipt.pack_id!==studioImport.packId)throw Error('Creator handover receipt did not match the approved source.');
   }
   if(r.error||!row||row.id!==id||row.tenant_id!==user.tenantId||row.module_id!==module||row.revision!==revision||Object.entries(fields).some(([key,value])=>row[key]!==value))throw Error('Save receipt did not match the reviewed lesson.');
   setReviewNote('');preparedPack.current=null;setStudioImport(null);setEditing(row);if(savedReceipt){setReceiptRequested(row.id);cache.setQueryData(['creator-handover-receipt',user.id,user.tenantId,user.role,user.roles,module,row.id],savedReceipt);}setForm(lessonForm(row));setMessage(savedReceipt?'Draft saved with verified creator handover receipt. Teaching edits require a new revision; publication is separate.':status==='published'?'Published lesson record verified.':status==='archived'?'Archived lesson record verified.':'Draft saved.');
   await cache.invalidateQueries({queryKey:key});await cache.invalidateQueries({queryKey:['reusable-lessons']});
  }catch(e){if(alive.current){if(dispatched){setUncertain(true);setMessage('Lesson save could not be confirmed. Your editor is retained. Refresh the lesson list and check the recorded revision before opening another editor.');}else setMessage(e instanceof Error?e.message:'Lesson could not be saved.');}}
  finally{writeLock.current=false;if(alive.current)setBusy(false);}
 }
 if(!allowed)return <DashboardLayout title="Build lessons"><p role={authLoading?'status':'alert'}>{authLoading?'Checking teaching access…':'An active teaching or academic management role and verified centre are required.'}</p></DashboardLayout>;
 return <DashboardLayout title="Build lessons" subtitle="Arrange your curriculum, preview it and publish when ready"><ModuleJourney teacher moduleId={module}/>
 {!module?<p>Select a teaching module first.</p>:<div className="grid gap-6 lg:grid-cols-[16rem_1fr]"><aside><Button disabled={busy||lessons.isLoading||lessons.isFetching||lessons.isError} onClick={()=>choose(null)}>New lesson</Button>
 {lessons.isError?<p role="alert">Lessons failed to load. <button className="underline" onClick={()=>lessons.refetch()}>Retry</button></p>:lessons.isLoading?<p role="status">Loading…</p>:<ol className="mt-4 space-y-2">{lessons.data?.map(l=><li key={l.id}><button disabled={busy} onClick={()=>choose(l)} className="w-full rounded-lg border p-3 text-left"><span className="block font-semibold">{l.position}. {l.title}</span><span className="text-xs text-muted-foreground">{l.status} · version {l.revision}</span></button></li>)}</ol>}</aside>
 <section className="min-w-0 space-y-4">
 <CourseStarterPicker disabled={busy||uncertain||lessons.isLoading||lessons.isFetching||lessons.isError} existing={(lessons.data||[]).filter(l=>l.tenant_id===user?.tenantId&&l.module_id===module)} onApply={prepareStarter} onOpenExisting={id=>{
   if(!allowed||writeLock.current||uncertain||lessons.isLoading||lessons.isFetching||lessons.isError)return;
   const match=(lessons.data||[]).find(l=>l.id===id&&l.tenant_id===user?.tenantId&&l.module_id===module&&l.status!=='archived');
   if(!match)return;
   if(editing?.id===match.id){setMessage('This lesson is already open in the editor.');return;}
   if((editing||form.title.trim()||form.body.trim())&&!window.confirm('Open the recorded lesson? Unsaved editor changes will be lost.'))return;
   choose(match);setPreview(true);setMessage('Recorded lesson opened for review. Nothing was saved or published.');
 }}/>
 {user?.role==='lecturer'&&<section className="rounded-xl border p-4 space-y-3" aria-label="Approved course creator handover">
 <h2 className="font-semibold">Approved creator materials · January draft</h2>
 <p className="text-sm text-muted-foreground">Choose a January starter and load an approved creator revision into a new draft. The first save records the exact source privately; publication is separate.</p>
 <Button type="button" variant="outline" disabled={busy||uncertain||!!editing||!preparedPack.current||lessons.isLoading||lessons.isFetching||lessons.isError} onClick={()=>void studioHandover()}>Find approved materials</Button>
 {studioItems&&<ul className="space-y-2">{studioItems.map(item=><li key={item.id} className="flex flex-wrap items-center justify-between gap-2 border-t pt-2"><span className="break-words">{item.title} · v{item.revision}</span><Button type="button" variant="outline" disabled={busy||uncertain||!!editing||!preparedPack.current} onClick={()=>void studioHandover(item)}>Load into private draft editor</Button></li>)}</ul>}
 {studioImport&&<div className="rounded-lg border p-3 text-sm" role="status"><strong>Approved source · version {studioImport.revision}</strong><p>{studioImport.title}</p><p>Save this exact source first. You can edit teaching content in the saved draft afterwards.</p></div>}
 </section>}
 {editing&&receiptRequested!==editing.id&&<Button variant="outline" disabled={busy||uncertain} onClick={()=>setReceiptRequested(editing.id)}>Check creator handover receipt</Button>}
 {editing&&receiptRequested===editing.id&&receipt.isLoading&&<p role="status">Checking creator handover receipt…</p>}
 {editing&&receiptRequested===editing.id&&receipt.isSuccess&&receipt.data===null&&<p className="text-sm text-muted-foreground">No verified creator handover receipt for this lesson.</p>}
 {editing&&receiptRequested===editing.id&&receipt.data&&<section aria-label="Verified creator handover" className="rounded-xl border p-4 space-y-2"><h2 className="font-semibold">Verified creator handover</h2><p className="text-sm">Approved source version {receipt.data.source_revision} · linked to initial lesson version {receipt.data.initial_revision}</p><p className="text-sm break-all">Source record: {receipt.data.source_id}</p><p className="text-sm text-muted-foreground">This private receipt records the original imported revision, not approval of subsequent edits or publication.</p></section>}
 {editing&&receiptRequested===editing.id&&receipt.isError&&<p className="text-sm text-muted-foreground">Creator handover receipt unavailable. Existing lesson review rules still apply.</p>}
 <JanuaryWorksheetLibrary disabled={busy||uncertain}/>
 <ReviewedObjectivePicker moduleId={module} mode="group" initialObjective={params.get('objective')||''} disabled={busy||uncertain||lessons.isLoading||lessons.isFetching||lessons.isError} onApply={prepareGroup}/>
 {source&&<section className="rounded-xl border p-3 space-y-2" aria-label="Shared teaching follow-up"><p className="font-semibold text-sm">Shared teaching objective: {source.objective.objective_code}</p><p className="text-sm text-muted-foreground">After the group teaching and diagnostic check, select this same reviewed objective in each learner’s plan and prepare differentiated practice.</p><Link className="inline-flex min-h-11 items-center text-sm font-semibold underline" to={'/lecturer/learning-plans?'+new URLSearchParams({module,objective:source.objective.id})} onClick={e=>{if(writeLock.current||((form.title.trim()||form.body.trim())&&!window.confirm('Open individual plans? Unsaved lesson edits will not be transferred.')))e.preventDefault();}}>Prepare individual follow-up</Link></section>}
 <details className="rounded-xl border p-4"><summary className="cursor-pointer font-semibold min-h-8">Copy a published lesson</summary><p className="my-3 text-sm text-muted-foreground">Search lessons you can access. A copy starts as a new draft in this module and can be edited independently.</p>
 <label className="block">Find a lesson<Input value={copySearch} maxLength={80} onChange={e=>setCopySearch(e.target.value)}/></label>
 {reusable.isFetching&&<p role="status">Searching…</p>}{reusable.isError&&<p role="alert">Could not search lessons. Try again.</p>}
 {copySearch.trim().length>=2&&reusable.data?.length===0&&<p>No matching published lessons.</p>}
 <ul className="mt-3 space-y-2">{reusable.data?.map(l=><li key={l.id} className="flex flex-wrap items-center justify-between gap-3 border-t pt-2"><span>{l.title} · version {l.revision}</span><Button variant="outline" disabled={busy||uncertain} onClick={()=>{if(!writeLock.current&&window.confirm('Replace the editor contents with a new draft copy? Unsaved edits will be lost.')){setReviewNote('');preparedPack.current=packReferenceLines(l.body)[0]||null;setStudioImport(null);setStudioItems(null);setSource(null);setEditing(null);setForm({...lessonForm(l),status:'draft',position:Math.max(0,...(lessons.data||[]).map(x=>x.position))+1});setPreview(true);setMessage('Copy ready to review. Save as draft or publish when ready.');}}}>Use as new draft</Button></li>)}</ul></details>
 {editing&&<details className="rounded-xl border p-4"><summary className="cursor-pointer font-semibold min-h-8">Version history · current version {editing.revision}</summary>
 <p className="my-3 text-sm text-muted-foreground">Restore content into the editor, review it, then save a new version. Existing history is preserved.</p>
 {history.isLoading?<p role="status">Loading versions…</p>:history.isError?<p role="alert">Version history failed to load. <button className="underline" onClick={()=>history.refetch()}>Retry</button></p>:<ol className="space-y-3">{history.data?.map(v=><li key={v.revision} className="border-t pt-3"><details><summary className="cursor-pointer">Version {v.revision} · {new Date(v.created_at).toLocaleString()} · {v.snapshot.status}</summary><h3 className="mt-3 font-semibold">{v.snapshot.title}</h3><p className="whitespace-pre-wrap break-words text-sm my-3">{v.snapshot.body}</p><Button disabled={busy||uncertain} variant="outline" onClick={()=>{if(!writeLock.current&&window.confirm('Load this version into the editor? Unsaved edits will be lost.')){setReviewNote('');preparedPack.current=packReferenceLines(v.snapshot.body)[0]||null;setSource(null);setForm({...lessonForm(v.snapshot),status:'draft'});setPreview(true);setMessage(`Version ${v.revision} loaded for review. Nothing has been published.`);}}}>Load version {v.revision} for review</Button></details></li>)}</ol>}
 {history.data?.length===historyLimit&&<Button variant="ghost" onClick={()=>setHistoryLimit(x=>x+20)}>Load earlier versions</Button>}</details>}
 <div className="flex items-center justify-between"><h2 className="text-xl font-bold">{editing?'Edit lesson':'New lesson'}</h2><Button variant="outline" onClick={()=>setPreview(!preview)}>{preview?'Edit content':'Preview lesson'}</Button></div>
 {preview?<article className="rounded-xl border p-5"><h3 className="text-xl font-bold">{form.title||'Untitled lesson'}</h3><p className="mt-4 whitespace-pre-wrap break-words">{form.body}</p>{form.transcript&&<p className="mt-4 whitespace-pre-wrap">Transcript: {form.transcript}</p>}</article>:<fieldset disabled={busy||uncertain} className="space-y-4"><legend className="sr-only">Lesson content</legend>
 <label className="block">Title<Input value={form.title} readOnly={!!studioImport} maxLength={200} onChange={e=>setForm({...form,title:e.target.value})}/></label>
 <label className="block">Order in module<Input type="number" min={1} step={1} value={form.position} onChange={e=>setForm({...form,position:Number(e.target.value)})}/></label>
 <label className="block">Lesson instructions and content<Textarea rows={10} value={form.body} readOnly={!!studioImport} maxLength={100000} onChange={e=>setForm({...form,body:e.target.value})}/></label>
 <label className="block">Video HTTPS URL (optional)<Input type="url" value={form.video_url} readOnly={!!studioImport} onChange={e=>setForm({...form,video_url:e.target.value})}/></label>
 <p className="text-sm text-muted-foreground">Use a licensed video file that supports browser playback. External links are shareable; keep confidential learner recordings in the protected classroom archive.</p>
 <label className="block">Video transcript<Textarea rows={5} value={form.transcript} readOnly={!!studioImport} onChange={e=>setForm({...form,transcript:e.target.value})}/></label>
 <label className="block">Related resource HTTPS URL (optional)<Input type="url" value={form.resource_url} readOnly={!!studioImport} onChange={e=>setForm({...form,resource_url:e.target.value})}/></label>
 </fieldset>}
 {(preparedPack.current||packReferenceLines(form.body).length>0)&&<section className="rounded-lg border p-3 space-y-2" aria-label="January tutor release review"><p className="text-sm">January pack saves require the installed server review boundary. Only the assigned tutor may publish an exact saved draft after centre release approval. Non-IELTS lessons also require a current academic mapping approval for the actual module. No automatic release.</p><label className="block text-sm">Tutor review note (scope, source and answer checks; no learner data)<Textarea rows={3} maxLength={500} value={reviewNote} disabled={busy||uncertain||user?.role!=='lecturer'} onChange={e=>setReviewNote(e.target.value)}/></label></section>}
 <div className="flex flex-wrap gap-3"><Button disabled={busy||uncertain||lessons.isLoading||lessons.isFetching||lessons.isError||form.body.includes(lessonPreparationMarker)} onClick={()=>save('published')}>{busy?'Saving…':'Publish lesson'}</Button><Button disabled={busy||uncertain||lessons.isLoading||lessons.isFetching||lessons.isError} variant="outline" onClick={()=>save('draft')}>Save as draft</Button>{editing&&<Button disabled={busy||uncertain||lessons.isLoading||lessons.isFetching||lessons.isError} variant="outline" onClick={()=>save('archived')}>Archive</Button>}</div>
 {form.body.includes(lessonPreparationMarker)&&<p className="text-sm text-muted-foreground">Preparation or starter draft only. Complete the module-specific review, replace any remaining planning prompts, and remove the preparation marker before publishing.</p>}
 {uncertain&&<Button variant="outline" disabled={busy||lessons.isFetching} onClick={()=>void lessons.refetch()}>Refresh stored lessons for reconciliation</Button>}
 <p role="status">{message}</p><p className="text-sm text-muted-foreground">Each save keeps a version snapshot. Publishing a new version requires learners to confirm completion again. Saving a draft removes this lesson from learner view.</p>
 </section></div>}</DashboardLayout>;
}
