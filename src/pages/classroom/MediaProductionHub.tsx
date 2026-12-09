import MediaAssetRegister from '@/components/classroom/MediaAssetRegister';
import {useState} from 'react';
import {Link} from 'react-router-dom';
import {Archive,ArrowRight,CalendarDays,CheckCircle2,ClipboardCheck,Monitor,ShieldCheck,Video} from 'lucide-react';
import DashboardLayout from '@/components/layout/DashboardLayout';
import AudioReadinessCheck from '@/components/labs/AudioReadinessCheck';
import {Button} from '@/components/ui/button';
import {useAuth} from '@/contexts/AuthContext';
import {activeRoleVerified} from '@/lib/roleMembership';

type MediaRole='lecturer'|'programme_leader'|'centre_director'|'superadmin';
type LinkItem={title:string;description:string;to:string;icon:typeof Video};
const routes:Record<MediaRole,LinkItem[]>={
 lecturer:[
  {title:'Teaching calendar',description:'Choose an assigned lesson and verify its delivery and recording settings.',to:'/lecturer/class-scheduler',icon:CalendarDays},
  {title:'Classroom screen',description:'Test touch, camera, audio, network and OBS setup.',to:'/classroom-screen',icon:Monitor},
  {title:'Teams classes',description:'Open the authorised class and its teaching controls.',to:'/lecturer/classroom',icon:Video},
  {title:'Class release',description:'Record actual completion and submit approved resources for review.',to:'/lecturer/class-release',icon:ClipboardCheck},
  {title:'Private lesson archive',description:'Open released recordings in your allocated teaching scope.',to:'/lecturer/lesson-archive',icon:Archive},
  {title:'Learning materials',description:'Manage authorised module resources.',to:'/lecturer/materials',icon:Archive},
 ],
 programme_leader:[
  {title:'Programme class release',description:'Review completed sessions and approved release evidence.',to:'/programme/class-release',icon:ClipboardCheck},
  {title:'Programme timetable',description:'Review the schedule and teaching allocations.',to:'/programme/schedule',icon:CalendarDays},
  {title:'Classroom screen',description:'Review physical teaching and local recording setup.',to:'/classroom-screen',icon:Monitor},
 ],
 centre_director:[
  {title:'Classroom equipment',description:'Review devices, condition and maintenance evidence.',to:'/director/classroom-devices',icon:Monitor},
  {title:'Microsoft Education',description:'Check institutional account, Teams and recording connection readiness.',to:'/director/microsoft-education',icon:Video},
  {title:'Class release approvals',description:'Review session evidence and controlled publication.',to:'/director/class-release',icon:ClipboardCheck},
  {title:'Production readiness',description:'Review the recorded integration, security and operational evidence.',to:'/director/readiness',icon:ShieldCheck},
  {title:'Classroom screen',description:'Test the display and review OBS, camera and audio preparation.',to:'/classroom-screen',icon:Monitor},
 ],
 superadmin:[
  {title:'Platform readiness',description:'Review recorded launch evidence and activation dependencies.',to:'/landlord/readiness',icon:ShieldCheck},
  {title:'Infrastructure',description:'Review provider configuration and service responsibilities.',to:'/landlord/infrastructure',icon:Monitor},
  {title:'Centre directory',description:'Review verified centres and responsible operational staff.',to:'/landlord/centres',icon:CalendarDays},
 ],
};
const checks=[
 'Verify the assigned session, room, named tutor and recording permission.',
 'Confirm privacy notice and appropriate permissions, especially for learners under 18.',
 'Select the approved camera, microphone and screen; check a short local test.',
 'Use approved institutional Teams or local OBS recording; do not upload to personal accounts.',
 'Confirm the actual class finish and follow the review, retention and release workflow.',
 'Use a separate approval and permission process for promotional or public material.',
] as const;

export default function MediaProductionHub(){
 const {user}=useAuth();
 const role=user?.role as MediaRole|undefined;
 if(!user?.id||!activeRoleVerified(user)||!role||!Object.prototype.hasOwnProperty.call(routes,role)||(role!=='superadmin'&&!user.tenantId))return <DashboardLayout title="Media operations"><p role="alert">Verified teaching or centre-management access is required.</p></DashboardLayout>;
 return <MediaWorkspace key={JSON.stringify([user.id,user.tenantId,role])} role={role}/>;
}
function MediaWorkspace({role}:{role:MediaRole}){
 const [completed,setCompleted]=useState<number[]>([]);
 return <DashboardLayout title="Media operations" subtitle="Prepare, capture, review and release teaching media" showShortcuts={false}>
  <div className="space-y-5">
   <MediaAssetRegister/>
   <section className="overflow-hidden rounded-2xl border bg-card shadow-sm">
    <div className="bg-primary p-5 text-primary-foreground sm:p-7">
     <div className="flex items-center gap-2 text-sm font-semibold"><Video aria-hidden="true" className="size-5"/>UniPathway media studio</div>
     <h2 className="mt-3 text-2xl font-bold">Private academic media, from lesson to release</h2>
     <p className="mt-2 max-w-3xl text-sm leading-relaxed text-primary-foreground/90">Use the existing classroom, recording and publication services for your role. This workspace does not start a recording, enable a provider, publish a file or grant access to another centre.</p>
    </div>
    <div className="grid gap-2 p-4 sm:grid-cols-3">
     {['Prepare equipment','Capture with permission','Review and release'].map((stage,i)=><div className="flex min-w-0 items-center gap-3 rounded-lg border p-3" key={stage}><span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/10 font-semibold text-primary">{i+1}</span><span className="text-sm font-semibold">{stage}</span></div>)}
    </div>
   </section>
   <section aria-labelledby="media-tools">
    <h2 id="media-tools" className="text-lg font-bold">Your authorised media tools</h2>
    <div className="mt-3 grid gap-3 md:grid-cols-2 xl:grid-cols-3">{routes[role].map(({title,description,to,icon:Icon})=><Link key={to} to={to} className="group flex min-w-0 items-start gap-3 rounded-xl border bg-card p-4 shadow-sm hover:border-primary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"><Icon aria-hidden="true" className="size-5"/></span><span className="min-w-0 flex-1"><span className="block font-semibold">{title}</span><span className="mt-1 block text-sm text-muted-foreground">{description}</span></span><ArrowRight aria-hidden="true" className="size-4 shrink-0 text-muted-foreground"/></Link>)}</div>
   </section>
   {role!=='superadmin'&&<AudioReadinessCheck/>}
   <section className="rounded-xl border bg-card p-4 sm:p-6" aria-labelledby="media-checklist">
    <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 id="media-checklist" className="flex items-center gap-2 font-bold"><CheckCircle2 aria-hidden="true" className="size-5 text-primary"/>Session preparation checklist</h2><p className="mt-2 text-sm text-muted-foreground">A local checklist for this visit only. It is not an institutional approval, saved audit record or evidence of service readiness.</p></div><Button variant="outline" onClick={()=>setCompleted([])} disabled={!completed.length}>Reset checklist</Button></div>
    <p role="status" className="mt-4 text-sm font-medium">{completed.length} of {checks.length} items checked</p>
    <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted" aria-hidden="true"><div className="h-full bg-primary" style={{width:(100*completed.length/checks.length)+'%'}}/></div>
    <div className="mt-3 divide-y">{checks.map((label,index)=><label key={label} className="flex min-h-11 items-start gap-3 py-3 text-sm"><input className="mt-1 size-4 shrink-0" type="checkbox" checked={completed.includes(index)} onChange={e=>setCompleted(old=>e.target.checked?[...new Set([...old,index])]:old.filter(n=>n!==index))}/><span>{label}</span></label>)}</div>
   </section>
   <section className="rounded-xl border bg-secondary/30 p-4 sm:p-5">
    <h2 className="font-semibold">Production integration boundary</h2>
    <p className="mt-2 text-sm text-muted-foreground">Teams recording transfer, OBS ingestion, private storage, captioning and publication depend on independent provider activation and centre approval. Promotional asset management and cross-centre media administration require their own roles, consent and audit controls. No production readiness status is inferred from these links.</p>
   </section>
  </div>
 </DashboardLayout>;
}
