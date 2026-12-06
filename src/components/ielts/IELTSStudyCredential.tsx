import {useCallback,useEffect,useRef,useState} from 'react';
import {Link} from 'react-router-dom';
import {Button} from '@/components/ui/button';
import {Textarea} from '@/components/ui/textarea';
import {db} from '@/lib/db';
import {useAuth} from '@/contexts/AuthContext';
import {pakistanClassTime} from '@/lib/classroomExperience';
import {credentialRole,readCredentialWorkspace,credentialReceipt,shareReceipt,studyHours,type CredentialRole,type CredentialWorkspace,type Credential,type CredentialState} from '@/lib/ieltsStudyCredential';
export default function IELTSStudyCredential(){
 const {user}=useAuth();
 if(!user?.id||!user.tenantId||!user.roles?.includes(user.role)||!credentialRole(user.role))return null;
 return <Panel key={JSON.stringify([user.id,user.tenantId,user.role,user.roles])} tenant={user.tenantId} actor={user.id} role={user.role}/>;
}
function Panel({tenant,actor,role}:{tenant:string;actor:string;role:CredentialRole}){
 const [data,setData]=useState<CredentialWorkspace|null>(null),[busy,setBusy]=useState(false),[loaded,setLoaded]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const [selected,setSelected]=useState(''),[note,setNote]=useState(''),[shared,setShared]=useState<{id:string;code:string;minutes:number;expires_at:string}|null>(null);
 const lock=useRef(false),active=useRef(true);
 useEffect(()=>{active.current=true;return()=>{active.current=false;};},[]);
 const refresh=useCallback(async(clearCode=true)=>{
  if(lock.current)return;lock.current=true;setBusy(true);setData(null);setError('');if(clearCode)setShared(null);
  try{const q=await db.rpc('get_ielts_credential_workspace',{p_tenant:tenant,p_role:role});if(q.error)throw Error();const w=readCredentialWorkspace(q.data,tenant,actor,role);if(active.current)setData(w);}
  catch{if(active.current){setShared(null);setError('Study credential records could not be verified. No credential or public verification is assumed.');}}
  finally{lock.current=false;if(active.current){setBusy(false);setLoaded(true);}}
 },[tenant,actor,role]);
 async function command(action:'request'|'withdraw'|'issue'|'reject'|'revoke',record?:Credential){
  if(lock.current||!data?.enabled)return;
  const expected=action==='request'?'pending':action==='withdraw'?'withdrawn':action==='issue'?'issued':action==='reject'?'rejected':'revoked';
  const id=record?.id||crypto.randomUUID(),student=record?.student_id||actor,rev=record?.revision||0,mins=record?.minutes||data.verified_minutes||0;
  if(mins<1||role==='centre_director'&&(!record||record.student_id===actor||note.trim().length<5))return;
  if(!window.confirm(action==='request'?'Request a private credential from your currently approved study-time evidence? It will not be shared publicly.':action==='issue'?'Issue this credential after independently reviewing the recorded evidence?':action==='revoke'?'Revoke this study-time credential? Shared verification will report revocation.':action==='reject'?'Reject this credential request?':'Withdraw this pending request?'))return;
  lock.current=true;setBusy(true);setError('');setNotice('');setShared(null);
  try{const q=await db.rpc('manage_ielts_credential',{p_tenant:tenant,p_role:role,p_request:crypto.randomUUID(),p_action:action,p_id:id,p_revision:rev,p_note:role==='centre_director'?note.trim():null});
   if(q.error||!credentialReceipt(q.data,tenant,student,id,rev+1,expected as CredentialState,mins))throw Error();
   if(active.current){setSelected('');setNote('');setNotice('Credential decision recorded.');}
  }catch{if(active.current){setData(null);setError('Credential action not confirmed. Refresh to reconcile the existing record before another decision.');}lock.current=false;if(active.current)setBusy(false);return;}
  lock.current=false;if(active.current)await refresh();
 }
 async function share(record:Credential,allow:boolean){
  if(lock.current||role!=='student'||!data?.enabled)return;
  if(!window.confirm(allow?'Create a new verification code? Anyone with the code may check the approved study-time total and status. No name is returned. Any previous code will stop working.':'Stop sharing this credential? Its existing verification code will stop working.'))return;
  lock.current=true;setBusy(true);setError('');setNotice('');setShared(null);
  try{const q=await db.rpc('share_ielts_credential',{p_tenant:tenant,p_id:record.id,p_revision:record.revision,p_enabled:allow});if(q.error)throw Error();const code=shareReceipt(q.data,tenant,actor,record.id,record.revision+1,allow);
   if(active.current){if(code&&record.expires_at)setShared({id:record.id,code,minutes:record.minutes,expires_at:record.expires_at});setNotice(allow?'New code created. Save it now; the application does not retain the raw code.':'Public sharing stopped.');}
  }catch{if(active.current){setData(null);setError('Sharing change not confirmed. Refresh to check the recorded state. If the code was lost, explicitly rotate it again.');}lock.current=false;if(active.current)setBusy(false);return;}
  lock.current=false;if(active.current)await refresh(false);
 }
 function download(){
  if(!shared)return;
  const r=data?.credentials.find(x=>x.id===shared.id);
  if(!r||r.state!=='issued'||!r.source_current||!r.share_active||r.expires_at===null||Date.parse(r.expires_at)<=Date.now())return;
  let url='';
  try{const statement=['UNIPATHWAY | Study-time verification statement','Independently approved study time: '+studyHours(shared.minutes),'Verification expires: '+shared.expires_at,'Verify at https://unipathway.pk/verify/ielts-study-time','Verification code: '+shared.code,'Share only with the intended verifier. The code verifies the recorded study-time total and status, not your identity or a qualification. Not an official IELTS result or signed diploma.'].join('\n');
   url=URL.createObjectURL(new Blob([statement],{type:'text/plain;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='unipathway-study-time-verification.txt';document.body.appendChild(a);a.click();a.remove();
  }catch{setError('Download unavailable. Save the displayed code securely.');}
  finally{if(url)window.setTimeout(()=>URL.revokeObjectURL(url),1000);}
 }
 const activeCredential=data?.credentials.some(c=>c.state==='pending'||c.state==='issued');
 const shareRecord=shared&&data?.credentials.find(c=>c.id===shared.id&&c.state==='issued'&&c.share_active&&c.source_current&&!!c.expires_at&&Date.parse(c.expires_at)>Date.now());
 return <section className="surface-card p-4 sm:p-5 space-y-4" aria-labelledby="ielts-credential-heading">
  <div className="flex flex-wrap justify-between items-start gap-3"><div className="min-w-0"><h3 id="ielts-credential-heading" className="text-lg font-semibold">Verifiable study-time statement</h3><p className="mt-1 text-sm text-muted-foreground">A separately reviewed statement of approved actual study minutes. Not a course-completion certificate, official IELTS result, identity proof or signed diploma.</p></div><Button type="button" variant="outline" disabled={busy} onClick={()=>{setNotice('');void refresh();}}>{busy?'Checking…':loaded?'Refresh credentials':'Check credentials'}</Button></div>
  {error&&<p role="alert" className="rounded-lg border p-3 text-sm">{error}</p>}{notice&&<p role="status" className="text-sm">{notice}</p>}
  {data&&!data.enabled&&<p className="text-sm">Study-time credential issuance is not activated for this centre.</p>}
  {data?.enabled&&<>
   {role==='student'&&<div className="rounded-lg border p-3 space-y-2"><p className="font-semibold">Current independently approved evidence: {studyHours(data.verified_minutes||0)}</p><Button type="button" disabled={busy||!data.verified_minutes||activeCredential} onClick={()=>void command('request')}>Request private statement</Button>{activeCredential&&<p className="text-xs text-muted-foreground">One pending or issued statement at a time. Ask the centre to review an expired or outdated statement before requesting a replacement.</p>}</div>}
   {shared&&shareRecord&&<div className="rounded-lg border p-4 space-y-2"><h4 className="font-semibold">Save your new verification code now</h4><p className="text-sm">The code is shown once. Anyone holding it can verify the recorded hours and status. Do not post it publicly.</p><label className="block text-sm">Verification code<Textarea readOnly rows={3} className="mt-1 font-mono break-all" value={shared.code} onFocus={e=>e.currentTarget.select()}/></label><div className="flex flex-wrap gap-2"><Button type="button" onClick={download}>Download verification statement</Button><Button type="button" variant="outline" onClick={()=>setShared(null)}>Hide code</Button></div><Link to="/verify/ielts-study-time" className="inline-flex min-h-11 items-center text-sm font-medium underline">Open verification page</Link></div>}
   {!data.credentials.length?<p className="rounded-lg border p-3 text-sm">No recorded credential requests in this verified view.</p>:<div className="grid gap-2 lg:grid-cols-2">{data.credentials.map(c=>{const expired=!!c.expires_at&&Date.parse(c.expires_at)<=Date.now();return <article className="rounded-lg border p-3 min-w-0 space-y-2" key={c.id}><div className="flex flex-wrap justify-between gap-2"><h4 className="font-semibold">{studyHours(c.minutes)} study time</h4><span className="text-xs capitalize">{c.state==='issued'&&expired?'Expired':c.state}</span></div>{c.student_name&&<p className="text-sm break-words">{c.student_name}</p>}<p className="text-xs">Requested {pakistanClassTime(c.requested_at)} PKT{c.expires_at?' · expires '+pakistanClassTime(c.expires_at)+' PKT':''}</p>{!c.source_current&&<p className="text-sm text-muted-foreground">Underlying evidence changed or is unavailable; independent review required.</p>}
    {role==='student'&&<div className="flex flex-wrap gap-2">{c.state==='pending'&&<Button type="button" variant="outline" disabled={busy} onClick={()=>void command('withdraw',c)}>Withdraw request</Button>}{c.state==='issued'&&!expired&&c.source_current&&<Button type="button" disabled={busy} onClick={()=>void share(c,true)}>{c.share_active?'Rotate verification code':'Enable sharing'}</Button>}{c.share_active&&<Button type="button" variant="outline" disabled={busy} onClick={()=>void share(c,false)}>Stop sharing</Button>}</div>}
    {role==='centre_director'&&c.student_id!==actor&&['pending','issued'].includes(c.state)&&<div className="space-y-2">{selected!==c.id?<Button type="button" variant="outline" disabled={busy} onClick={()=>{setSelected(c.id);setNote('');}}>Review request</Button>:<><label className="block text-sm">Independent decision note<Textarea rows={2} maxLength={500} value={note} onChange={e=>setNote(e.target.value)}/></label><div className="flex flex-wrap gap-2">{c.state==='pending'?<><Button type="button" disabled={busy||!c.source_current||note.trim().length<5} onClick={()=>void command('issue',c)}>Issue statement</Button><Button type="button" variant="outline" disabled={busy||note.trim().length<5} onClick={()=>void command('reject',c)}>Reject</Button></>:<Button type="button" variant="outline" disabled={busy||note.trim().length<5} onClick={()=>void command('revoke',c)}>Revoke statement</Button>}</div></>}</div>}
   </article>;})}</div>}
  </>}
  <p className="text-xs text-muted-foreground">Verification checks current supporting evidence, revocation and expiry. Sharing is voluntary and can be stopped. The public check never returns holder names or other private academic details.</p>
 </section>;
}
