import CampusOperations from '@/components/security/CampusOperations';
import CampusAccess from '@/components/security/CampusAccess';
import {Link} from 'react-router-dom';
import SiteOperations from '@/components/security/SiteOperations';
import {SITE_OPERATIONS_ENABLED} from '@/lib/siteOperations';
import {useEffect,useState,useRef} from 'react';
import DashboardLayout from '@/components/layout/DashboardLayout';
import SecurityCentrePicker,{useSecurityPrincipal,securityLink} from '@/components/security/SecurityCentrePicker';
import {db} from '@/lib/db';
import {supabase} from '@/integrations/supabase/client';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {toast} from 'sonner';
type Camera={id:string;tenant_id:string;name:string;location:string;enabled:boolean;security_live:boolean;security_playback:boolean};
type Session={url:string;expiresAt:string;mimeType:string};
export default function SecurityWorkspace(){const {user}=useSecurityPrincipal();return <SecurityDesk key={`${user?.id}:${user?.tenantId}:${user?.role}:${user?.roles?.join(',')}`}/>;}
function SecurityDesk(){
 const {user}=useSecurityPrincipal();
 const tenant=user?.tenantId,role=user?.role;
 const verified=SITE_OPERATIONS_ENABLED&&!!user?.id&&!!user.tenantId&&user.roles?.includes(user.role)&&
  ['security_officer','superadmin'].includes(user.role);
 const manager=verified&&user!.role==='superadmin';
 const canConfigure=manager;
 const [cameras,setCameras]=useState<Camera[]>([]),[refresh,setRefresh]=useState(0),[loading,setLoading]=useState(true),[error,setError]=useState('');
 const [selected,setSelected]=useState(''),[mode,setMode]=useState<'live'|'playback'>('live'),[start,setStart]=useState(''),[end,setEnd]=useState(''),[reason,setReason]=useState('');
 const [session,setSession]=useState<Session|null>(null),[busy,setBusy]=useState(false),[mediaError,setMediaError]=useState(false);
 const operation=useRef(false),mounted=useRef(true);
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;};},[]);
 const [draft,setDraft]=useState({name:'',location:'',provider_camera_id:'',enabled:false,security_live:false,security_playback:false});
 useEffect(()=>{
  let active=true;setLoading(true);setError('');setCameras([]);setSelected('');setSession(null);
  if(!verified){setLoading(false);return()=>{active=false;};}
  const request=db.rpc('get_unipathway_security_camera_inventory',{p_tenant:tenant,p_role:role});
  void request
   .then(({data,error:e})=>{
    if(!active)return;
    if(e||!Array.isArray(data)||data.length>500||data.some((row:Camera)=>!row||row.tenant_id!==tenant||typeof row.id!=='string'||typeof row.name!=='string'||typeof row.location!=='string'||typeof row.enabled!=='boolean'||typeof row.security_live!=='boolean'||typeof row.security_playback!=='boolean'))setError('Centre camera inventory could not be verified. No camera access is available.');
    else setCameras(data);
    setLoading(false);
   },()=>{if(active){setError('Camera inventory could not be verified.');setLoading(false);}});
  return()=>{active=false;};
 },[verified,tenant,role,refresh]);
 useEffect(()=>{if(!session)return;const timer=setTimeout(()=>{setSession(null);toast.info('Viewing session expired. Request a new session to continue.');},Math.max(0,Date.parse(session.expiresAt)-Date.now()));return()=>clearTimeout(timer);},[session]);
 const camera=cameras.find(c=>c.id===selected);
 async function open(){
  if(!verified||loading||!camera||!camera.enabled||busy||operation.current||(!manager&&!(mode==='live'?camera.security_live:camera.security_playback)))return;
  if(mode==='playback'){
   const from=Date.parse(start),to=Date.parse(end);
   if(!reason.trim()||reason.trim().length<5||!Number.isFinite(from)||!Number.isFinite(to)||to<=from||to>Date.now()||to-from>86_400_000){
    setError('Playback requires a past time range of no more than 24 hours and an incident or review reason.');
    return;
   }
  }
  operation.current=true;setBusy(true);setSession(null);setMediaError(false);setError('');try{
  const result=await supabase.functions.invoke('cctv-access',{body:{cameraId:camera.id,tenantId:user!.tenantId,role:user!.role,siteScoped:SITE_OPERATIONS_ENABLED,mode,startsAt:mode==='playback'?new Date(start).toISOString():null,endsAt:mode==='playback'?new Date(end).toISOString():null,reason:mode==='playback'?reason.trim():null}});
  if(result.error){let message='CCTV is unavailable. Ask your administrator to check the gateway connection.';try{message=(await result.error.context.json()).error||message;}catch{/* Non-JSON provider errors retain the safe fallback message. */}throw Error(message);}
  if(!result.data?.url||!result.data?.expiresAt)throw Error('No viewing session returned.');
  const stream=new URL(result.data.url);
  const expiry=Date.parse(result.data.expiresAt);
  if(stream.protocol!=='https:'||stream.username||stream.password||!Number.isFinite(expiry)||expiry<=Date.now()||expiry>Date.now()+15*60000||!['video/mp4','application/vnd.apple.mpegurl'].includes(result.data.mimeType))
   throw Error('The camera provider did not return a current secure viewing session.');
  if(mounted.current)setSession({url:stream.href,expiresAt:result.data.expiresAt,mimeType:result.data.mimeType});
 }catch(e){if(mounted.current)setError(e instanceof Error?e.message:'Unable to open camera');}finally{operation.current=false;if(mounted.current)setBusy(false);}}
 async function save(){if(!canConfigure||!user?.tenantId||busy)return;setBusy(true);try{const result=await db.rpc('campus_camera',{p_tenant:user.tenantId,p_camera:null,p_enabled:false,p_guard:false,p_name:draft.name,p_location:draft.location,p_reference:draft.provider_camera_id});
  if(result.error||typeof result.data!=='string')throw Error('Camera registration was not confirmed for this centre.');setDraft({name:'',location:'',provider_camera_id:'',enabled:false,security_live:false,security_playback:false});setRefresh(n=>n+1);toast.success('Camera registered');}catch{toast.error('Camera could not be saved. Check the centre and camera reference.');}finally{setBusy(false);}}
 return <DashboardLayout title="Security · CCTV" subtitle="Authorised live view and recorded playback">
  <SecurityCentrePicker/>
  <Link to={securityLink("/security/facilities",user?.tenantId,user?.role)} className="mb-4 inline-flex min-h-11 items-center rounded-lg border bg-card px-3 text-sm font-medium">Facilities, card access and audit</Link>
  <section className="mb-5 rounded-2xl border bg-card p-5"><h2 className="font-bold">Centre camera workspace</h2><p className="mt-2 text-sm text-muted-foreground">Choose an authorised camera to request a short-lived viewing session. Playback requires a time range and reason. Viewing requests are logged. Video becomes available after your CCTV provider is connected.</p></section>
  {!verified&&role!=='centre_director'&&<p role="alert" className="mb-4 rounded-xl border p-4">{SITE_OPERATIONS_ENABLED?'Select a centre as owner or use an assigned security officer account.':'Campus security activation is pending.'}</p>}
  {canConfigure&&<CampusOperations owner tenant={tenant!} onPrepared={()=>setRefresh(n=>n+1)}/>}
  {SITE_OPERATIONS_ENABLED&&tenant&&role==='centre_director'&&user?.roles?.includes(role)&&<CampusOperations tenant={tenant!}/>}
  {canConfigure&&<CampusAccess key={refresh} tenant={user!.tenantId!} cameras={cameras}/>}
  {verified&&loading&&<p role="status">Loading centre cameras…</p>}
  {error&&<p role="alert" className="mb-4 rounded-xl border border-destructive p-4">{error}</p>}
  {verified&&!loading&&!error&&!cameras.length&&<p className="mb-4 rounded-xl border p-5">No cameras are available to this account. The owner must register cameras and grant access.</p>}
  {verified&&<section className="grid min-w-0 gap-4 rounded-2xl border bg-card p-3 sm:p-5 sm:grid-cols-2">
   <label className="text-sm font-semibold">Camera<select disabled={busy} className="mt-1 min-h-11 w-full rounded-lg border bg-background p-2" value={selected} onChange={e=>{setSelected(e.target.value);setSession(null);}}><option value="">Select a camera</option>{cameras.map(c=><option key={c.id} value={c.id}>{c.name} — {c.location}{!c.enabled?' (disabled)':''}</option>)}</select></label>
   <label className="text-sm font-semibold">View<select disabled={busy} className="mt-1 min-h-11 w-full rounded-lg border bg-background p-2" value={mode} onChange={e=>{setMode(e.target.value as 'live'|'playback');setSession(null);}}><option value="live">Live</option>{canConfigure&&<option value="playback">Playback</option>}</select></label>
   {mode==='playback'&&<><label>From (your device timezone)<Input disabled={busy} type="datetime-local" value={start} onChange={e=>setStart(e.target.value)}/></label><label>To (maximum 24 hours)<Input disabled={busy} type="datetime-local" value={end} onChange={e=>setEnd(e.target.value)}/></label><label className="sm:col-span-2">Reason for playback<Input disabled={busy} value={reason} maxLength={500} onChange={e=>setReason(e.target.value)} placeholder="Incident or review reference"/></label></>}
   <Button disabled={busy||!camera?.enabled||(!manager&&!(mode==='live'?camera?.security_live:camera?.security_playback))||(mode==='playback'&&(!start||!end||reason.trim().length<5))} onClick={()=>void open()}>{busy?'Requesting…':mode==='live'?'Open live view':'Open playback'}</Button>
   {session&&<div className="sm:col-span-2"><video key={session.url} controls autoPlay muted playsInline controlsList="nodownload" onError={()=>setMediaError(true)} className="aspect-video w-full rounded-xl bg-black"><source src={session.url} type={session.mimeType}/></video><Button className="mt-3" variant="outline" onClick={()=>setSession(null)}>Stop viewing</Button>{mediaError&&<p role="alert">This stream cannot play in your browser. Ask your CCTV administrator for a supported media format.</p>}</div>}
  </section>}
  {canConfigure&&cameras.length>0&&<section className="mt-6 space-y-3 rounded-2xl border bg-card p-5"><h2 className="font-bold">Camera permissions</h2><p>Disabling a camera or guard access removes its guard assignments. Existing links can last up to 15 minutes.</p>{cameras.map(c=><div key={c.id} className="flex flex-wrap items-center gap-4 border-b py-3"><span className="font-semibold">{c.name}</span>{(['enabled','security_live'] as const).map(key=><label key={key} className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" disabled={busy||(key==='security_live'&&!c.enabled)} checked={c[key]} onChange={async e=>{const checked=e.target.checked;setBusy(true);setSession(null);try{const result=await db.rpc('campus_camera',{p_tenant:user!.tenantId,p_camera:c.id,p_enabled:key==='enabled'?checked:c.enabled,p_guard:key==='security_live'?checked:c.security_live,p_name:null,p_location:null,p_reference:null});
    if(result.error||result.data!==c.id)throw Error('Permission update not confirmed');}catch{toast.error('Permission update could not be confirmed for this centre.');}finally{setBusy(false);setRefresh(n=>n+1);}}}/>{key==='enabled'?'Enabled':'Allow assigned guards'}</label>)}</div>)}</section>}
  {canConfigure&&<details className="mt-6 rounded-2xl border bg-card p-5"><summary className="cursor-pointer font-bold">Register a camera</summary><p className="my-3 text-sm text-muted-foreground">Register the provider camera reference only. Store passwords and gateway credentials server-side. Enable viewing only after connecting the gateway.</p><form onSubmit={e=>{e.preventDefault();void save();}} className="grid gap-3 sm:grid-cols-2">{(['name','location','provider_camera_id'] as const).map(key=><label key={key}>{key==='provider_camera_id'?'Provider camera reference':key==='name'?'Camera name':'Location'}<Input required maxLength={key==='name'?100:160} value={draft[key]} onChange={e=>setDraft({...draft,[key]:e.target.value})}/></label>)}<Button disabled={busy||!user?.tenantId} type="submit">Save camera</Button></form></details>}
 {verified&&SITE_OPERATIONS_ENABLED&&<div className="mt-5"><SiteOperations kind="cctv_audit"/></div>}
 </DashboardLayout>;
}
