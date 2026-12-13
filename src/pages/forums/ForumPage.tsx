import {useRef,useState} from 'react';
import {Link,useSearchParams} from 'react-router-dom';
import {useQuery} from '@tanstack/react-query';
import {MessageSquare,ShieldCheck,BookOpen,CalendarDays,FolderOpen,ArrowRight} from 'lucide-react';
import DashboardLayout from '@/components/layout/DashboardLayout';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {Textarea} from '@/components/ui/textarea';
import {useAuth} from '@/contexts/AuthContext';
import {db} from '@/lib/db';
import CommunityPromptPicker from '@/components/learning/CommunityPromptPicker';
import {canUseActiveRole} from '@/lib/roleMembership';
import {matchesLocalSearch} from '@/lib/localSearch';
import {readCommunitySnapshot,verifyCommunityAction,type CommunityScope,type CommunityRole,type CommunityAction,type Topic,type Reply} from '@/lib/learning/communitySpace';
const roles=['student','lecturer','programme_leader','centre_director'] as const;
const uuid=(value:string|null)=>value===null||/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(value);
export default function ForumPage(){
 const {user,loading}=useAuth(),[params]=useSearchParams();
 const m=params.get('module'),thread=params.get('thread');
 const permitted=!loading&&!!user?.id&&!!user.tenantId&&canUseActiveRole(user,roles);
 if(!permitted||!uuid(m)||!uuid(thread)||(!m&&thread))return <DashboardLayout title="Learning community"><section className="rounded-xl border bg-card p-5"><p role={loading?'status':'alert'}>{loading?'Checking community membership…':'A verified teaching or student role, centre and valid module reference are required. No discussions have been loaded.'}</p><Button asChild variant="outline" className="mt-3"><Link to="/workspace">Open my services</Link></Button></section></DashboardLayout>;
 const scope:CommunityScope={tenantId:user!.tenantId!,actorId:user!.id,role:user!.role as CommunityRole};
 return <CommunityWorkspace key={JSON.stringify([scope,user!.roles,m,thread])} scope={scope} moduleId={m} threadId={thread}/>;
}
function CommunityWorkspace({scope,moduleId,threadId}:{scope:CommunityScope;moduleId:string|null;threadId:string|null}){
 const [,setParams]=useSearchParams();
 const [search,setSearch]=useState(''),[spaceSearch,setSpaceSearch]=useState(''),[filter,setFilter]=useState('all'),[title,setTitle]=useState(''),[body,setBody]=useState(''),[reply,setReply]=useState(''),[busy,setBusy]=useState(false),[notice,setNotice]=useState('');
 const lock=useRef(false),request=useRef<{key:string;id:string}|null>(null);
 const state=useQuery({queryKey:['community-space',scope.tenantId,scope.actorId,scope.role,moduleId,threadId],retry:false,staleTime:0,gcTime:0,refetchOnMount:'always',queryFn:async()=>{
  const r=await db.rpc('get_uni_community_space',{t:scope.tenantId,r:scope.role,m:moduleId,thread:threadId});
  if(r.error)throw Error('Community access could not be verified. Your centre must accept the managed service first.');
  return readCommunitySnapshot(r.data,scope,moduleId,threadId);
 }});
 const snapshot=!state.isFetching&&!state.isError?state.data:null;
 const student=scope.role==='student',teacher=scope.role==='lecturer';
 const choose=(m:string|null,topic:string|null=null)=>{if(lock.current)return;const params=new URLSearchParams();if(m)params.set('module',m);if(topic)params.set('thread',topic);setParams(params);};
 const home=student?'/student/courses':teacher?'/lecturer/teaching':scope.role==='programme_leader'?'/programme/modules':'/director/programmes';
 const support=student?'/student/support':teacher?'/lecturer/messages':'/communications';
 const scoped=(path:string)=>path+'?'+new URLSearchParams({module:moduleId||''});
 const refresh=()=>void state.refetch();
 async function act(action:CommunityAction,target:string|null,subject='',message=''){
  if(!moduleId||!snapshot?.enabled||lock.current)return;
  const post=action==='post'||action==='reply';
  const key=JSON.stringify([action,target,subject.trim(),message.trim()]);
  if(post&&request.current?.key!==key)request.current={key,id:crypto.randomUUID()};
  const requestId=post?request.current!.id:null,expected=requestId||target;
  if(!expected)return;
  lock.current=true;setBusy(true);setNotice('');
  try{
   const response=await db.rpc('act_uni_community_space',{t:scope.tenantId,r:scope.role,m:moduleId,op:action,target,request_id:requestId,title:subject.trim(),body:message.trim()});
   if(response.error)throw Error('Action not confirmed. Check your access and retry the same draft or refresh.');
   const status=verifyCommunityAction(response.data,scope,moduleId,action,expected);
   request.current=null;
   if(action==='post'){setTitle('');setBody('');}
   if(action==='reply')setReply('');
   setNotice(post?'Received by the community service · '+status+'. Posts and replies need staff review before other learners can see them.':'Moderation action confirmed. Refreshing current records.');
   await state.refetch();
  }catch{setNotice('Action not confirmed. Refresh before trying again. Retrying the unchanged draft reuses its request reference.');}
  finally{lock.current=false;setBusy(false);}
 }
 const controls=(item:Topic|Reply,kind:'thread'|'reply')=>snapshot?.can_moderate?<div className="mt-3 flex flex-wrap gap-2">
 {item.moderation_status==='pending'&&!item.mine&&<Button type="button" size="sm" className="min-h-11" disabled={busy} onClick={()=>void act(kind==='thread'?'approve_thread':'approve_reply',item.id)}>Approve {kind==='thread'?'topic':'reply'}</Button>}
 {item.moderation_status==='pending'&&item.mine&&<p className="w-full text-xs text-muted-foreground">Another assigned staff reviewer must approve your own contribution.</p>}
 {item.moderation_status!=='rejected'&&<Button type="button" size="sm" variant="outline" className="min-h-11" disabled={busy} onClick={()=>{if(window.confirm('Reject or withdraw this content from other learners? The review record is retained.'))void act(kind==='thread'?'reject_thread':'reject_reply',item.id);}}>Reject / withdraw</Button>}
 {kind==='thread'&&item.moderation_status==='approved'&&<><Button type="button" size="sm" variant="outline" disabled={busy} onClick={()=>void act((item as Topic).is_pinned?'unpin':'pin',item.id)}>{(item as Topic).is_pinned?'Unpin':'Pin'} topic</Button><Button type="button" size="sm" variant="outline" disabled={busy} onClick={()=>void act((item as Topic).is_locked?'unlock':'lock',item.id)}>{(item as Topic).is_locked?'Unlock':'Lock'} replies</Button></>}
 {kind==='reply'&&item.moderation_status==='approved'&&<Button type="button" variant="outline" disabled={busy} onClick={()=>void act((item as Reply).is_solution?'unsolution':'solution',item.id)}>{(item as Reply).is_solution?'Remove solution marker':'Mark as solution'}</Button>}
 </div>:null;
 const spaces=(snapshot?.spaces||[]).filter(s=>matchesLocalSearch(s.title+' '+(s.code||''),spaceSearch));
 const topics=(snapshot?.topics||[]).filter(t=>(filter==='all'||filter===t.moderation_status)&&matchesLocalSearch(t.title+' '+t.content,search));
 const current=snapshot?.spaces.find(s=>s.id===moduleId);
 return <DashboardLayout title="Learning community" subtitle="Private module spaces · questions, discussion and tutor review">
  <div className="min-w-0 space-y-5">
   <section className="rounded-2xl border bg-card p-4 sm:p-6">
    <div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0 flex-1"><p className="text-xs font-semibold uppercase tracking-wide text-primary">Study together</p><h2 className="mt-1 text-xl font-bold">Your learning spaces</h2><p className="mt-2 text-sm text-muted-foreground">Participate only in authorised modules. New contributions require human review; no public profile directory or open peer messaging.</p></div><Button type="button" variant="outline" disabled={busy||state.isFetching} onClick={refresh}>Refresh community</Button></div>
    <div className="mt-3 flex flex-wrap gap-2"><Button asChild variant="outline"><Link to={home}>{student?'My courses':'My teaching or programmes'}</Link></Button><Button asChild variant="outline"><Link to={support}>Contact the centre privately</Link></Button>{student&&<Button asChild variant="outline"><Link to="/student/wellbeing">Welfare and safeguarding</Link></Button>}</div>
    <p className="mt-3 flex items-start gap-2 text-xs text-muted-foreground"><ShieldCheck className="size-4 shrink-0" aria-hidden="true"/>Do not share contact details, confidential records, passwords or assessment answers. Use private centre support to raise concerns; this forum does not provide emergency support.</p>
   </section>
   {state.isFetching?<p role="status">Verifying your learning spaces…</p>:state.isError?<section role="alert" className="rounded-xl border bg-card p-5"><h2 className="font-semibold">Community service unavailable</h2><p className="mt-2 text-sm">The managed module access and moderation service could not be verified. No legacy forum records or unreviewed content are loaded.</p><Button type="button" variant="outline" className="mt-3" onClick={()=>choose(null)}>Return to learning spaces</Button></section>:snapshot&&<>
    {!snapshot.enabled&&<p role="status" className="rounded-xl border bg-card p-4 text-sm">Module discussion is not enabled by your centre. Continue using existing lessons, classes and private support.</p>}
    <section aria-label="Authorised module spaces" className="grid gap-4 lg:grid-cols-[minmax(0,16rem)_minmax(0,1fr)]">
     <aside className="min-w-0 rounded-xl border bg-card p-3 sm:p-4"><label className="block text-sm font-medium">Find a learning space<Input className="mt-2 min-h-11" type="search" maxLength={120} value={spaceSearch} onChange={e=>setSpaceSearch(e.target.value)}/></label><p className="mt-2 text-xs text-muted-foreground">{spaces.length} matching visible modules (up to 200 listed)</p><nav aria-label="Learning spaces" className="mt-3 max-h-[28rem] space-y-1 overflow-y-auto">{spaces.map(space=><button key={space.id} type="button" disabled={busy} aria-current={space.id===moduleId?'page':undefined} className={`block min-h-12 w-full rounded-lg border p-2 text-left text-sm [overflow-wrap:anywhere] ${space.id===moduleId?'border-primary bg-primary/5':'hover:bg-accent'}`} onClick={()=>choose(space.id)}><span className="block font-medium">{space.title}</span><span className="text-xs text-muted-foreground">{space.code||'Module'}</span></button>)}</nav>{!spaces.length&&<p className="mt-3 text-sm">No matching authorised modules.</p>}</aside>
     <div className="min-w-0 space-y-4">
      {!current?<section className="rounded-xl border bg-card p-5"><h2 className="font-semibold">Choose a module space</h2><p className="mt-2 text-sm text-muted-foreground">Each space is connected to its existing learning and teaching tools.</p></section>:<>
       <section className="min-w-0 rounded-xl border bg-card p-4 [overflow-wrap:anywhere]"><h2 className="text-lg font-semibold">{current.title}</h2>{(student||teacher)&&<nav aria-label="Module space tools" className="mt-3 grid gap-2 sm:grid-cols-3">{[[BookOpen,'Lessons',student?'/student/lessons':'/lecturer/lessons'],[CalendarDays,'Classes',student?'/student/classroom':'/lecturer/classroom'],[FolderOpen,'Materials',student?'/student/materials':'/lecturer/materials']].map(([Icon,label,path])=>{const ToolIcon=Icon as typeof BookOpen;return <Link key={String(path)} className="flex min-h-11 min-w-0 items-center gap-2 rounded-lg border p-2 text-sm font-semibold hover:bg-accent" to={scoped(String(path))}><ToolIcon className="size-4 shrink-0" aria-hidden="true"/>{String(label)}<ArrowRight className="ml-auto size-4 shrink-0" aria-hidden="true"/></Link>})}</nav>}</section>
       {snapshot.enabled&&(snapshot.selected?<section className="min-w-0 space-y-4 rounded-xl border bg-card p-4 sm:p-5 [overflow-wrap:anywhere]"><Button type="button" variant="outline" disabled={busy} onClick={()=>choose(moduleId)}>Back to topics</Button><article><p className="text-xs text-muted-foreground">{snapshot.selected.moderation_status} · {snapshot.selected.mine?'Your topic':'Community topic'}{snapshot.selected.is_pinned?' · Pinned':''}</p><h2 className="mt-2 text-xl font-semibold">{snapshot.selected.title}</h2><p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed">{snapshot.selected.content}</p>{controls(snapshot.selected,'thread')}</article>
        <h3 className="border-t pt-3 font-semibold">Visible replies (up to 100)</h3>{snapshot.replies.map(item=><article key={item.id} className="rounded-lg border p-3"><p className="text-xs text-muted-foreground">{item.mine?'Your reply':'Community reply'} · {item.moderation_status}{item.is_solution?' · Reviewed solution':''}</p><p className="mt-2 whitespace-pre-wrap text-sm">{item.content}</p>{controls(item,'reply')}</article>)}
        {snapshot.selected.moderation_status==='approved'&&!snapshot.selected.is_locked?<div className="space-y-2"><label className="block text-sm font-medium">Draft a reply<Textarea className="mt-2" rows={4} maxLength={4000} value={reply} disabled={busy} onChange={e=>setReply(e.target.value)}/></label><Button type="button" disabled={busy||reply.trim().length<3} onClick={()=>void act('reply',threadId,'',reply)}>Submit reply for review</Button></div>:<p className="text-sm text-muted-foreground">Replies require an approved, unlocked topic.</p>}
       </section>:<><section className="rounded-xl border bg-card p-4"><h3 className="font-semibold">Ask a study question</h3><p className="mt-1 text-xs text-muted-foreground">Your submission is private to you and the authorised review team until approved.</p>{snapshot.can_moderate&&<CommunityPromptPicker disabled={busy} onUse={(nextTitle,nextBody)=>{if((title.trim()||body.trim())&&!window.confirm('Replace your current unsent topic draft?'))return;setTitle(nextTitle);setBody(nextBody);setNotice('Original prompt prepared for module-specific review. Nothing has been submitted.');}}/>}<label className="mt-3 block text-sm font-medium">Topic title<Input className="mt-2" maxLength={160} value={title} disabled={busy} onChange={e=>setTitle(e.target.value)}/></label><label className="mt-3 block text-sm font-medium">Topic content<Textarea className="mt-2" rows={4} maxLength={4000} value={body} disabled={busy} onChange={e=>setBody(e.target.value)}/></label><Button type="button" className="mt-3 min-h-11" disabled={busy||title.trim().length<3||body.trim().length<3} onClick={()=>void act('post',null,title,body)}>Submit topic for review</Button></section>
       <section className="space-y-3 rounded-xl border bg-card p-4" aria-label="Module discussion topics"><h3 className="flex items-center gap-2 font-semibold"><MessageSquare className="size-4" aria-hidden="true"/>Discussion topics</h3><div className="grid gap-2 sm:grid-cols-2"><label className="text-sm font-medium">Search topics<Input type="search" className="mt-1" maxLength={120} value={search} onChange={e=>setSearch(e.target.value)}/></label><label className="text-sm font-medium">Topic status<select className="mt-1 block min-h-11 w-full rounded-lg border bg-background px-2" value={filter} onChange={e=>setFilter(e.target.value)}>{['all','pending','approved','rejected'].map(value=><option key={value}>{value}</option>)}</select></label></div><p role="status" className="text-sm text-muted-foreground">{topics.length} matching topics from up to 50 visible records</p>{topics.map(item=><article key={item.id} className="rounded-lg border p-3 [overflow-wrap:anywhere]"><p className="text-xs text-muted-foreground">{item.moderation_status}{item.is_pinned?' · Pinned':''}{item.mine?' · Yours':''} · {item.reply_count} visible replies</p><button type="button" disabled={busy} className="mt-1 block min-h-11 text-left font-semibold underline underline-offset-4" onClick={()=>choose(moduleId,item.id)}>{item.title}</button><p className="line-clamp-2 whitespace-pre-wrap text-sm text-muted-foreground">{item.content}</p></article>)}{!topics.length&&<p className="text-sm">No matching visible topics. Pending content is not shared with other learners.</p>}</section></>)}
      </>}
     </div>
    </section>
   </>}
   <p role="status" className="text-sm">{notice}</p>
  </div>
 </DashboardLayout>;
}
