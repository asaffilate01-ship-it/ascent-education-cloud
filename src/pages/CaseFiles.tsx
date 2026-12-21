import {documentPayload,signedBody,templates} from '@/lib/caseMailTools';
import {useEffect, useRef, useState} from 'react';
import {Link, useLocation, useSearchParams} from 'react-router-dom';
import {ArrowLeft, FolderOpen, Mail, ListChecks, Search} from 'lucide-react';
import DashboardLayout from '@/components/layout/DashboardLayout';
import VerifySession from '@/components/auth/RecruitmentVerification';
import {useAuth} from '@/contexts/AuthContext';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {db} from '@/lib/db';
import {caseRoles} from '@/lib/caseRoles';
import {activeRoleVerified} from '@/lib/roleMembership';

const labels = {candidate:'Tutor applicant',student:'Student',application:'Application',course:'Course',module:'Module',tutor:'Tutor / lecturer',staff:'Staff'};
type Kind=keyof typeof labels;
type FileRow={id:string;kind:Kind;title:string;record_id:string;updated:string};
type Task={id:string;instruction:string;due:string;completed?:string;assignee:string};
type MailRow={id:string;subject:string;sender:string;addresses:string;direction:string;occurred:string};
type Message=MailRow&{body:string};
type Draft={id:string;subject:string;recipient:string;state:string;created:string};
type Detail={documents?:boolean;file:string;messages:MailRow[];tasks:Task[];outbox:Draft[];events:{id:number;actor:string;action:string;item:string;happened:string}[];sender:string|null};
type Inbox={files:FileRow[];tasks:Task[];sender:string|null};
type Actor={id:string;role:string;centre:string;email:string};
const date=(s:string)=>new Date(s).toLocaleString('en-GB',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Karachi'});
const input='min-h-11 w-full rounded-lg border bg-background px-3 py-2 text-sm';
const panel='min-w-0 rounded-2xl border bg-card p-4 sm:p-5 space-y-4';
const row='flex w-full min-h-12 items-center justify-between gap-3 rounded-lg border px-3 py-3 text-left text-sm hover:bg-muted focus-visible:ring-2';
function pakistanDay(){
 const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Karachi',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());
 return ['year','month','day'].map(key=>parts.find(part=>part.type===key)?.value).join('-');
}

export default function CaseFiles(){
 const {user}=useAuth();
 return <DashboardLayout title="Case files" subtitle="Correspondence, assigned work and history" showShortcuts={false}
 actions={<Button asChild variant="outline"><Link to="/communications"><Mail className="mr-2 size-4"/>All email</Link></Button>}>
 {user?.tenantId&&activeRoleVerified(user)&&caseRoles.includes(user.role)?
 <VerifySession mail><Files key={[user.id,user.tenantId,user.role].join('/')} id={user.id} centre={user.tenantId} role={user.role} email={user.email}/></VerifySession>:
 <p role="alert">Select a verified centre staff role to open case files.</p>}
 </DashboardLayout>
}
function Files({centre,id,role,email}:Actor){
 const categories=(Object.keys(labels) as Kind[]).filter(k=>k!=='candidate'&&(k!=='application'||['admissions_admin','centre_director'].includes(role)));
 const [params,change]=useSearchParams();
 const writing=params.get('compose')==='1'&&!params.has('message');
 const [typeFilter,filterFiles]=useState('all');
 const [deadline,filterTasks]=useState(params.get('view')==='overdue'?'overdue':'all');
 const [tasksFirst,prioritiseTasks]=useState(['tasks','overdue'].includes(params.get('view')||''));
 const [index,setIndex]=useState<Inbox>(),[selected,select]=useState<FileRow>(),[detail,show]=useState<Detail>();
 const today=pakistanDay();
 const visibleFiles=index?.files.slice(0,100).filter(f=>typeFilter==='all'||f.kind===typeFilter)??[];
 const visibleTasks=index?.tasks.filter(t=>deadline==='all'||(deadline==='today'?t.due===today:t.due<today))??[];
 const overdue=index?.tasks.filter(t=>t.due<today).length??0;

 useEffect(()=>{
  const view=params.get('view');
  prioritiseTasks(view==='tasks'||view==='overdue');
  filterTasks(view==='overdue'?'overdue':'all');
 },[params]);
 function switchList(tasks:boolean){
  const next=new URLSearchParams(params);
  if(tasks)next.set('view','tasks');else next.delete('view');
  change(next);
 }
 const location=useLocation();
 const ref=location.state?.caseRecord as {record:string;title:string;kind:Kind}|undefined;
 const message=params.get('message')||'';

 const [kind,setKind]=useState<Kind>('student'),[hits,results]=useState<{id:string;name:string}[]>([]);
 const [query,search]=useState(''),[fileSearch,setFileSearch]=useState(''),[page,setPage]=useState(0),[mailPage,setMailPage]=useState(0);
 const [mode,switchTab]=useState<'Mail'|'Tasks'|'History'|'Compose'>('Mail');
 const [opened,read]=useState<Message>(),[preview,review]=useState<(Draft&{document?:string;body:string;sender:string})>();
 const [to,setTo]=useState(''),[subject,setSubject]=useState(''),[body,setBody]=useState('');
 const [attachment,attach]=useState<File>();
 const [signature,sign]=useState(true);
 const [matches,setMatches]=useState<{kind:Kind;title:string;record:string}[]>();
 const [matching,matchingStatus]=useState('');
 const [validation,invalid]=useState('');
 const [busy,loading]=useState(false),[error,fail]=useState(''),[notice,tell]=useState('');
 const lock=useRef(false),alive=useRef(true);
 async function rpc(action:string,args:Record<string,unknown>={}){
  const {data,error}=await db.rpc('uni_case_work',{p_centre:centre,p_role:role,p_action:action,p_args:args});
  if(error||!data)throw Error();
  return data;
 }
 async function run(work:()=>Promise<void>){
  if(lock.current)return;
  lock.current=true;loading(true);fail('');tell('');
  try{await work()}catch{
   show(undefined);read(undefined);review(undefined);setIndex(undefined);results([]);
   fail('Unable to verify the request. Refresh before retrying. Check your centre access, two-step sign-in and case service availability.');
  }finally{if(alive.current){loading(false);lock.current=false}}
 }
 async function list(q=fileSearch,n=page){
  const data=await rpc('list',{search:q,offset:n*100});
  if(!Array.isArray(data.files)||!Array.isArray(data.tasks)
    ||data.files.some((f:FileRow)=>!f?.id||!Object.hasOwn(labels,f.kind)||typeof f.title!=='string'||!f.record_id)
    ||data.tasks.some((t:Task)=>!t?.id||typeof t.instruction!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(t.due)))throw Error();
  setIndex(data);setPage(n);
 }
 useEffect(()=>{alive.current=true;void run(()=>list());return()=>{alive.current=false}},[centre,id,role]);
 useEffect(()=>{
  let current=true;
  setMatches(undefined);matchingStatus('');
  if(!message||!['admissions_admin','hr_officer'].includes(role))return;
  matchingStatus('Checking for records with the same email address…');
  void rpc('matches',{message}).then(data=>{
   if(!current)return;
   if(!Array.isArray(data))throw Error();
   setMatches(data);matchingStatus(data.length?'Check the record before linking. An email address can be shared.':'No exact match. Choose a file manually.');
  }).catch(()=>{if(current)matchingStatus('Matching unavailable. Choose a file manually.')});
  return ()=>{current=false};
 },[message,centre,id,role]);
 async function load(file:string,n=0){
  const data=await rpc('detail',{file,offset:n*100});
  if(data.file!==file||![data.messages,data.tasks,data.outbox,data.events].every(Array.isArray))throw Error();
  show(data);setMailPage(n);
 }
 async function choose(f:FileRow){
  attach(undefined);invalid('');read(undefined);review(undefined);show(undefined);select(f);switchTab(writing?'Compose':'Mail');setTo('');setSubject('');setBody('');
  await load(f.id);
 }
 async function find(){
  results([]);
  const term=query.trim().replace(/[%_\\]/g,'');
  if(term.length<2){tell('Enter at least two letters or digits.');return}
  const [table,key,title]=kind==='application'?['applications','id','student_name']:kind==='course'?['programmes','id','title']:kind==='module'?['modules','id','title']:['profiles','user_id','full_name'];
  // Use the signed-in browser client's row policies. No privileged directory endpoint.
  const r=await db.from(table).select(key+','+title).eq('tenant_id',centre).ilike(title,'%'+term+'%').order(title).limit(20);
  if(r.error)throw Error();
  const found=(r.data??[]).map((v:Record<string,string>)=>({id:v[key],name:v[title]}));
  results(found);if(!found.length)tell('No accessible records match this search.');
 }
 async function openMessage(mid:string){
  const r=await db.rpc('uni_email_history',{p_centre:centre,p_message:mid,p_audit:false});
  if(r.error||r.data?.id!==mid)throw Error();
  read(r.data);window.dispatchEvent(new Event('uni:mail-refresh'));
 }
 function compose(m?:Message,forward=false){
  if((to||subject||body||attachment)&&!window.confirm('Replace the unsaved draft?'))return;
  attach(undefined);invalid('');review(undefined);setTo(!m||forward?'':m.direction==='inbound'?m.sender.match(/<([^>]+)>/)?.[1]||m.sender:m.addresses);
  setSubject(m?(forward?'Fwd: ':'Re: ')+m.subject:'');
  setBody(m&&forward?'\n\nForwarded message from '+m.sender+'\n'+m.body:'');switchTab('Compose');
 }
 const file=selected?.id;
 const changeFile=async(action:string,payload:Record<string,unknown>,note:string)=>{
  if(!file)return;
  await rpc(action,{file,...payload});if(action==='task')window.dispatchEvent(new Event('uni:tasks'));await load(file);await list();tell(note);
 };
 const pages=(n:number,more:boolean,go:(next:number)=>Promise<void>)=>(n>0||more)&&<div className="flex flex-wrap items-center justify-between gap-2">
 <Button variant="outline" disabled={!n||busy} onClick={()=>void run(()=>go(n-1))}>Previous</Button> Page {n+1}
 <Button variant="outline" disabled={!more||busy} onClick={()=>void run(()=>go(n+1))}>Next</Button></div>;
 return <div className="space-y-4 [overflow-wrap:anywhere]">
 <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
 {selected?<Button variant="outline" disabled={busy} onClick={()=>{if((body||subject||to||attachment)&&!window.confirm('Discard the unsaved message?'))return;attach(undefined);invalid('');select(undefined);show(undefined);read(undefined);review(undefined);setBody('');setSubject('');setTo('');void run(()=>list())}}><ArrowLeft className="mr-2 size-4"/>All files</Button>:<p>Private to your current role · Times in Pakistan</p>}
 <Button variant="outline" disabled={busy} onClick={()=>void run(async()=>{await list();if(file)await load(file,mailPage)})}>Refresh files</Button></div>
 {error&&<p className="rounded-lg border border-destructive p-4" role="alert">{error}</p>}
 {busy&&<p role="status">Checking case records…</p>}
 {notice&&<p role="status">{notice}</p>}
 {!selected&&writing&&<div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-muted p-4 text-sm">
 <p><strong>Write from case</strong> · Choose a file or find a record to keep the email with its history.</p>
 <Button variant="outline" onClick={()=>change({},{replace:true})}>Cancel</Button></div>}
 {message&&<section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-muted p-4 text-sm">
 <p>{file?'Confirm this file before linking the selected email.':'Choose an existing file or find a record to link the email.'}</p>
 <div className="flex gap-2">{file&&detail&&<Button disabled={busy} onClick={()=>void run(async()=>{await changeFile('link',{message},'Email linked.');change({},{replace:true});switchTab('Mail')})}>Link email</Button>}
 <Button variant="outline" onClick={()=>change({},{replace:true})}>Cancel link</Button></div></section>}
 {message&&!selected&&matching&&<section className={panel}>
 <h2 className="font-semibold">Suggested records</h2><p role="status" className="text-sm">{matching}</p>
 {matches?.slice(0,10).map(m=><button className={row} key={m.kind+m.record} disabled={busy} onClick={()=>void run(async()=>{
 const title=(m.title||labels[m.kind]).slice(0,120);
 const created=await rpc('create',{kind:m.kind,record:m.record,title});
 await choose({id:created.file,kind:m.kind,title,record_id:m.record,updated:''});
 })}>{labels[m.kind]} · {m.title} · {m.record.slice(0,8)} <strong>Open file</strong></button>)}
 {matches&&matches.length>10&&<p>More matches exist. Use record search to narrow the results.</p>}</section>}
 {!selected&&index&&ref&&Object.hasOwn(labels,ref.kind)&&typeof ref.title==='string'&&typeof ref.record==='string'&&
 <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-muted p-4">
 <span><strong>{labels[ref.kind]}</strong> · {ref.title} · {ref.record.slice(0,8)}</span>
 <Button disabled={busy} onClick={()=>void run(async()=>{
 const title=ref.title.slice(0,120);
 const created=await rpc('create',{kind:ref.kind,record:ref.record,title});
 await choose({id:created.file,kind:ref.kind,title,record_id:ref.record,updated:''});
 })}>Open or create file</Button></div>}
 {!selected&&index&&<>
 <div className="grid grid-cols-2 gap-2 xl:hidden">
 <Button variant={tasksFirst?'outline':'default'} aria-pressed={!tasksFirst} onClick={()=>switchList(false)}>Files</Button>
 <Button variant={tasksFirst?'default':'outline'} aria-pressed={tasksFirst} onClick={()=>switchList(true)}>Tasks · {index.tasks.length}</Button>
 </div>
 <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1.6fr)_minmax(18rem,1fr)]">
 <section className={panel+(tasksFirst?' hidden xl:block':'')}>
 <div className="flex flex-wrap items-center justify-between gap-2">
 <h2 className="flex items-center gap-2 font-semibold"><FolderOpen size={18}/>My files</h2>
 <a href="#find-record" className="inline-flex min-h-11 items-center rounded-lg border px-3 text-sm font-semibold hover:bg-muted">Find a record</a>
 </div>
 <form className="flex gap-2" onSubmit={e=>{e.preventDefault();void run(()=>list(fileSearch,0))}}>
 <Input className="min-w-0 flex-1" type="search" aria-label="Search files" value={fileSearch} placeholder="Search files by name" onChange={e=>setFileSearch(e.target.value)}/><Button className="shrink-0" disabled={busy}>Search</Button></form>
 <div className="flex flex-wrap items-center justify-between gap-2">
 <select aria-label="Filter files on this page" value={typeFilter} onChange={e=>filterFiles(e.target.value)} className="min-h-11 rounded-lg border bg-background px-3 text-sm">
 <option value="all">All record types</option>
 {Object.entries(labels).map(([key,name])=><option key={key} value={key}>{name}</option>)}
 </select>
 <span role="status" className="text-xs text-muted-foreground">{visibleFiles.length} shown on this page</span></div>
 {index.files.length>0&&!visibleFiles.length&&<Button variant="outline" onClick={()=>filterFiles('all')}>No matches here · Show all types</Button>}
 {visibleFiles.map(f=><button key={f.id} disabled={busy} className={row} onClick={()=>void run(()=>choose(f))}><span><strong>{f.title}</strong><br/>{labels[f.kind]} · {f.record_id.slice(0,8)}</span><span className="text-xs text-muted-foreground">{date(f.updated)}</span></button>)}
 {!index.files.length&&<p className="text-sm text-muted-foreground">No matching files. Find a centre record below to start one.</p>}
 {pages(page,index.files.length>100,n=>list(fileSearch,n))}
 <h3 id="find-record" tabIndex={-1} className="scroll-mt-24 border-t pt-4 font-semibold">Find a record</h3>
 <form className="grid gap-2 sm:grid-cols-[9rem_1fr_auto]" onSubmit={e=>{e.preventDefault();void run(find)}}>
 <select aria-label="Record type" className={input} value={kind} disabled={busy} onChange={e=>{setKind(e.target.value as Kind);results([])}}>
 {categories.map(k=><option key={k} value={k}>{labels[k]}</option>)}</select>
 <Input required minLength={2} disabled={busy} placeholder="Name or title" aria-label="Record name" value={query} onChange={e=>{search(e.target.value);results([])}}/><Button disabled={busy}><Search size={16} className="mr-2"/>Find</Button></form>
 <p className="text-xs text-muted-foreground">People search uses your centre directory. The server checks the selected role before opening a file.</p>
 {hits.map(h=><button key={h.id} className={row} disabled={busy} onClick={()=>void run(async()=>{
 const title=h.name.slice(0,120);const created=await rpc('create',{kind,record:h.id,title});
 await choose({id:created.file,kind,title,record_id:h.id,updated:''});results([]);
 })}>{h.name} · {h.id.slice(0,8)} <strong>Open file</strong></button>)}</section>
 <section className={panel+(!tasksFirst?' hidden xl:block':'')}>
 <h2 className="flex items-center gap-2 font-semibold"><ListChecks size={18}/>Assigned to me</h2>
 <div className="flex flex-wrap gap-1 rounded-xl bg-muted p-1">
 {([['all','All open'],['today','Today'],['overdue','Overdue · '+overdue]]).map(([key,label])=>
 <Button className="min-h-11 px-3" key={key} variant={deadline===key?'default':'ghost'} aria-pressed={deadline===key} onClick={()=>filterTasks(key)}>{label}</Button>)}
 </div>
 {!visibleTasks.length&&<p className="text-sm text-muted-foreground">{index.tasks.length?'No tasks in this view.':'No open tasks.'}</p>}
 {visibleTasks.map(t=><div key={t.id} className="space-y-2 border-t pt-3 text-sm">
 <p className={t.due<today?'font-semibold text-destructive':'text-muted-foreground'}>{t.due<today?'Overdue':t.due===today?'Due today':'Due'} · <time dateTime={t.due}>{t.due}</time></p>
 <p className="font-semibold">{t.instruction}</p>
 <Button variant="outline" disabled={busy} onClick={()=>{if(!window.confirm('Mark this task complete?\n'+t.instruction))return;void run(async()=>{await rpc('complete',{task:t.id});window.dispatchEvent(new Event('uni:tasks'));await list();tell('Task completed.')})}}>Mark complete</Button></div>)}
 {index.tasks.length>=100&&<p className="text-xs">Showing the first 100 open tasks by due date.</p>}
 </section>
 </div></>}
 {selected&&detail&&<section className={panel}>
 <div className="flex flex-wrap justify-between gap-3"><div><p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{labels[selected.kind]} · {selected.record_id.slice(0,8)}</p><h2 className="text-xl font-bold">{selected.title}</h2></div>
 <Button onClick={()=>switchTab('Compose')}><Mail aria-hidden size={16} className="mr-2"/>Write email</Button></div>
 <div className="flex flex-wrap gap-2 border-b pb-3">{(['Mail','Tasks','History','Compose'] as const).map(t=><Button key={t} aria-pressed={mode===t} variant={mode===t?'default':'ghost'} onClick={()=>switchTab(t)}>{t}</Button>)}</div>
 {mode==='Mail'&&<>
 {!opened&&<><p className="text-sm">To add correspondence, open a message in <Link className="underline" to="/communications">Email</Link> and choose “File email”.</p>
 {detail.messages.slice(0,100).map(m=><button key={m.id} className={row} disabled={busy} onClick={()=>void run(()=>openMessage(m.id))}><span><strong>{m.subject||'No subject'}</strong><br/>{m.direction==='inbound'?'From '+m.sender:'To '+m.addresses}</span><span className="text-xs">{date(m.occurred)}</span></button>)}
 {pages(mailPage,detail.messages.length>100,n=>load(selected.id,n))}
 {!detail.messages.length&&<p className="text-sm text-muted-foreground">No visible messages on this page.</p>}</>}
 {opened&&<article className="space-y-3"><Button variant="outline" onClick={()=>read(undefined)}>Back to correspondence</Button>
 <h3 className="font-semibold">{opened.subject}</h3><p className="text-sm">From {opened.sender} · To {opened.addresses}</p>
 <p className="whitespace-pre-wrap">{opened.body}</p><div className="flex flex-wrap gap-2">
 <Button onClick={()=>compose(opened)}>Reply</Button><Button variant="outline" onClick={()=>compose(opened,true)}>Forward text</Button>
 <Button variant="ghost" disabled={busy} onClick={()=>void run(async()=>{await changeFile('unlink',{message:opened.id},'Link removed. The original email is retained.');read(undefined)})}>Remove link</Button></div></article>}
 </>}
 {mode==='Tasks'&&<>
 <form className="grid gap-3 sm:grid-cols-2" onSubmit={e=>{e.preventDefault();const form=e.currentTarget;const values=Object.fromEntries(new FormData(form));void run(async()=>{await changeFile('task',values,'Task assigned.');form.reset()})}}>
 <label>Staff email<Input name="assignee" type="email" defaultValue={email} required/></label><label>Due date<Input name="due" type="date" required/></label>
 <label className="sm:col-span-2">Follow-up instruction<Input name="instruction" required maxLength={300}/></label>
 <p className="text-sm">Only the instruction and due date are shared. Keep confidential details in the file.</p>
 <Button disabled={busy}>Assign task</Button></form>
 {detail.tasks.map(t=><p key={t.id} className="border-t pt-3 text-sm">{t.instruction} · {t.assignee===id?'Me':t.assignee.slice(0,8)} · {t.completed?'Completed '+date(t.completed):'Due '+t.due}</p>)}</>}
 {mode==='History'&&<><p className="text-sm">Latest 100 file events. Email opens are logged separately in the domain archive.</p>
 {!detail.events.length&&<p>No file activity yet.</p>}
 <ol className="ml-2 border-l pl-4">{detail.events.map(e=><li key={e.id} className="relative py-3 text-sm"><span aria-hidden className="absolute -left-[1.3rem] top-5 size-2 rounded-full bg-primary"/><strong>{e.action.replaceAll('_',' ')}</strong> · {date(e.happened)} · {e.actor===id?'Me':e.actor.slice(0,8)} {e.item&&'· '+e.item.slice(0,8)}</li>)}</ol></>}
 {mode==='Compose'&&<>
 <p className="rounded-xl bg-muted p-3 text-sm">{detail.sender?'Sending as '+detail.sender:'Sending is disabled. You can save drafts for review.'}</p>
 <form className="grid gap-3" onSubmit={e=>{
 e.preventDefault();invalid('');
 const text=signature?signedBody(body,detail.sender):body;
 if(!body.trim()||text.length>50000){invalid('Enter a message of up to 50,000 characters including the signature.');return}
 const request=crypto.randomUUID();
 void run(async()=>{
 let enclosure;
 try{if(attachment)enclosure=await documentPayload(attachment)}
 catch(err){invalid(err instanceof Error?err.message:'Check the attachment.');return}
 if(!alive.current)return;
 await changeFile(enclosure?'document_draft':'draft',{recipient:to,subject,body:text,request,enclosure},'Draft saved. Open it below to review.');
 setTo('');setSubject('');setBody('');review(undefined);attach(undefined);
 })}}>
 <fieldset disabled={busy} className="grid min-w-0 gap-3">
 <label>Start from a template<select className={input} value="" onChange={e=>{
 const item=templates[Number(e.target.value)];
 if(!e.target.value||!item||((body||subject)&&!window.confirm('Replace the subject and message with this template?')))return;
 setSubject(item[0]);setBody(item[1]);
 }}><option value="">Choose a template</option>{templates.map(([title],i)=><option key={title} value={i}>{title}</option>)}</select></label>
 <label>To<Input required type="email" maxLength={254} value={to} onChange={e=>setTo(e.target.value)}/></label>
 <label>Subject<Input required maxLength={200} value={subject} onChange={e=>setSubject(e.target.value)}/></label>
 <label>Message<textarea required rows={7} className={input} maxLength={50000} value={body} onChange={e=>setBody(e.target.value)}/></label>
 {detail.sender&&<label className="flex min-h-11 items-center gap-2"><input type="checkbox" checked={signature} onChange={e=>sign(e.target.checked)}/>Include UniPathway signature</label>}
 {detail.sender&&signature&&<p className="whitespace-pre-line border-l-2 border-primary pl-3 text-sm">{signedBody('x',detail.sender).slice(3)}</p>}
 {detail.documents&&<div className="grid min-w-0 gap-2">
 {!attachment&&<label>Attach one PDF, PNG or JPEG (up to 1 MB)
 <Input type="file" accept=".pdf,.jpg,.jpeg,.png" onChange={e=>{attach(e.target.files?.[0]);invalid('');e.target.value=''}}/></label>}
 {attachment&&<Button type="button" variant="outline" className="h-auto min-h-11 whitespace-normal" onClick={()=>{attach(undefined);invalid('')}}>Remove {attachment.name}</Button>}
 </div>}
 {validation&&<p role="alert">{validation}</p>}
 <Button disabled={busy} className="justify-self-start">Save draft</Button></fieldset></form>
 <h3 className="font-semibold">Drafts and outgoing mail</h3>
 {detail.outbox.map(d=><button className={row} key={d.id} disabled={busy} onClick={()=>void run(async()=>{const v=await rpc('preview',{file,draft:d.id});review({...v,id:d.id})})}>{d.subject} · {d.recipient}<strong>{d.state}</strong></button>)}
 {preview&&<article className="space-y-3 rounded-xl border p-4"><p>From {preview.sender} · To {preview.recipient}</p><strong>{preview.subject}</strong>{preview.document&&<p>Attachment · {preview.document}</p>}<p className="whitespace-pre-wrap">{preview.body}</p>
 {detail.sender&&preview.state==='draft'&&<Button disabled={busy} onClick={()=>void run(async()=>{await changeFile('queue',{draft:preview.id},'Queued for sending.');review(undefined)})}>Confirm and queue email</Button>}
 {['draft','queued'].includes(preview.state)&&<Button variant="outline" disabled={busy} onClick={()=>void run(async()=>{await changeFile('cancel',{draft:preview.id},'Cancelled.');review(undefined)})}>Cancel message</Button>}
 {['unknown','sending'].includes(preview.state)&&<p>Check delivery with the provider before attempting another send.</p>}</article>}
 </>}
 </section>}
 </div>
}
