import {useEffect,useRef,useState} from 'react';
import {FileCheck2,ShieldCheck,Upload,LockKeyhole} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {useAuth} from '@/contexts/AuthContext';
import {vaultClient} from '@/integrations/supabase/franchise-vault-types';
import type {FranchisePlan} from '@/integrations/supabase/franchise-types';
import {pagedRows} from '@/lib/pagedRows';
import {VAULT_BUCKET,MAX_VAULT_BYTES,evidenceKinds,evidenceKindLabels,vaultEnabled,vaultRef,pdfFingerprint,parseVault,vaultStage,validReservation,matchesReservation,type Reservation,type ReservationInput,type Submission,type Scan,type Review,type ReviewInput,type Withdrawal,type WithdrawalInput,type VaultRecord,type EvidenceKind} from '@/lib/franchiseVault';
const field='mt-1 min-h-11 w-full rounded-lg border bg-background px-3 py-2';
const labels={reserved:'Upload reserved',expired:'Reservation expired',awaiting_security_review:'Quarantined pending security scan',quarantined:'Security quarantine',awaiting_hq_review:'Clean scan recorded · HQ review pending',accepted_for_planning:'Evidence accepted for planning',changes_requested:'Changes requested',withdrawn:'Withdrawn · access blocked'};

export default function FranchiseEvidenceVault({plan,hq}:{plan:FranchisePlan;hq:boolean}){
 const {user}=useAuth();
 const [open,setOpen]=useState(false);
 const allowed=!!user?.id&&(hq?user.role==='superadmin'&&user.roles?.includes('superadmin'):user.role==='centre_director'&&user.roles?.includes('centre_director')&&user.tenantId===plan.tenant_id);
 if(!allowed||!user)return null;
 return <section className="rounded-xl border bg-card p-4 sm:p-5 space-y-3" aria-labelledby="franchise-vault-title">
  <div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0"><h3 id="franchise-vault-title" className="flex items-center gap-2 text-lg font-semibold"><ShieldCheck className="size-5 shrink-0 text-primary" aria-hidden="true"/>Private onboarding evidence</h3><p className="mt-1 text-sm text-muted-foreground">Operator KYC, company, funding, lease and academic records · dedicated quarantine</p></div>{vaultEnabled()&&<Button type="button" variant="outline" aria-expanded={open} onClick={()=>setOpen(v=>!v)}>{open?'Close private evidence desk':'Open private evidence desk'}</Button>}</div>
  {!vaultEnabled()?<p role="status" className="rounded-lg border p-3 text-sm"><LockKeyhole className="mr-2 inline size-4" aria-hidden="true"/>Private document intake is not released. Managed storage, verified scanner, approved retention procedure and institutional access must be accepted first. Continue using opaque references.</p>:open?<Workspace key={[user.id,user.role,plan.tenant_id,plan.id].join(':')} tenant={plan.tenant_id} planId={plan.id} uid={user.id} hq={hq}/>:<p className="text-sm text-muted-foreground">Open the desk to verify centre-specific availability. No files are accessed by opening this commercial workspace.</p>}
 </section>;
}
function Workspace({tenant,planId,uid,hq}:{tenant:string;planId:string;uid:string;hq:boolean}){
 const [records,setRecords]=useState<VaultRecord[]|null>(null),[gate,setGate]=useState(false),[loading,setLoading]=useState(true),[error,setError]=useState(''),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false),[refresh,setRefresh]=useState(0);
 const [kind,setKind]=useState<EvidenceKind>('operator_identity'),[ref,setRef]=useState(''),[reservationFile,setReservationFile]=useState<File|null>(null),[uploadFile,setUploadFile]=useState<File|null>(null),[pending,setPending]=useState<ReservationInput|null>(null);
 const [selectedId,setSelectedId]=useState(''),[actionRef,setActionRef]=useState(''),[decision,setDecision]=useState<ReviewInput['decision']>('accepted_for_planning');
 const [confirmWithdraw,setConfirmWithdraw]=useState(false),[withdrawalRef,setWithdrawalRef]=useState('');
 const reserveInput=useRef<HTMLInputElement>(null),uploadInput=useRef<HTMLInputElement>(null),lock=useRef(false),alive=useRef(true),generation=useRef(0);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;generation.current++;lock.current=false}},[]);
 useEffect(()=>{
  const ticket=++generation.current,current=()=>alive.current&&ticket===generation.current;
  setRecords(null);setGate(false);setLoading(true);setError('');setReservationFile(null);setUploadFile(null);
  if(reserveInput.current)reserveInput.current.value='';if(uploadInput.current)uploadInput.current.value='';
  void(async()=>{try{
   const g=await vaultClient.rpc('get_uni_franchise_document_gate',{p_tenant:tenant});
   if(!current())return;
   if(g.error||typeof g.data!=='boolean')throw Error();
   if(!g.data){setReservationFile(null);setUploadFile(null);setPending(null);if(reserveInput.current)reserveInput.current.value='';if(uploadInput.current)uploadInput.current.value='';return;}
   setGate(true);
   const [d,s,c,r,w]=await Promise.all([
    pagedRows<Reservation>(()=>vaultClient.from('uni_franchise_documents').select('*').eq('tenant_id',tenant),current),
    pagedRows<Submission>(()=>vaultClient.from('uni_franchise_document_submissions').select('*').eq('tenant_id',tenant),current),
    pagedRows<Scan>(()=>vaultClient.from('uni_franchise_document_scans').select('*').eq('tenant_id',tenant),current),
    pagedRows<Review>(()=>vaultClient.from('uni_franchise_document_reviews').select('*').eq('tenant_id',tenant),current),
    pagedRows<Withdrawal>(()=>vaultClient.from('uni_franchise_document_withdrawals').select('*').eq('tenant_id',tenant),current)]);
   if(!current())return;setRecords(parseVault(d,s,c,r,w,tenant,uid,hq));
  }catch{if(current()){setGate(false);setReservationFile(null);setUploadFile(null);if(reserveInput.current)reserveInput.current.value='';if(uploadInput.current)uploadInput.current.value='';setError('Private evidence records could not be verified. No upload, download or review is available. Contact the authorised release operator.');}}
  finally{if(current())setLoading(false)}})();
  return()=>{generation.current++};
 },[tenant,uid,hq,refresh]);
 useEffect(()=>{
  if(!records||!pending)return;
  const recovered=records.find(r=>matchesReservation(r.document,pending,uid));
  if(recovered){setPending(null);setSelectedId(recovered.document.id);setReservationFile(null);setUploadFile(null);if(reserveInput.current)reserveInput.current.value='';if(uploadInput.current)uploadInput.current.value='';setNotice('Reserved document confirmed. Select the matching PDF to upload or confirm the existing stored file.');}
 },[records,pending,uid]);
 const ready=gate&&!error&&!loading&&!busy&&!!records;
 const selected=records?.find(r=>r.document.id===selectedId);
 const stage=selected?vaultStage(selected):null;
 const canUpload=!!selected&&!hq&&selected.document.created_by===uid&&selected.document.plan_id===planId&&stage==='reserved';
 const canReview=!!selected&&hq&&stage==='awaiting_hq_review'&&selected.document.created_by!==uid;
 const canRead=!!selected&&!selected.withdrawal&&selected.scan?.result==='clean'&&!!selected.submission;
 const scope=(r:VaultRecord)=>({tenant_id:tenant,plan_id:r.document.plan_id,document_id:r.document.id});
 function clearFile(){setUploadFile(null);if(uploadInput.current)uploadInput.current.value=''}
 function clearReservation(){setReservationFile(null);if(reserveInput.current)reserveInput.current.value=''}
 function choose(id:string){setSelectedId(id);setActionRef('');setWithdrawalRef('');setConfirmWithdraw(false);clearFile();}
 async function run(action:()=>Promise<void>,failure:string,reload=true){
  if(!ready||lock.current)return;
  lock.current=true;setBusy(true);setNotice('');
  try{await action();}
  catch{if(alive.current)setNotice(failure)}
  finally{lock.current=false;if(alive.current){setBusy(false);if(reload)setRefresh(v=>v+1)}}
 }
 async function reserve(e:React.FormEvent){
  e.preventDefault();if(hq||!reservationFile||(!pending&&!vaultRef(ref.trim()))||!ready)return;
  const selectedFile=reservationFile;
  await run(async()=>{
   const digest=await pdfFingerprint(selectedFile,pending?.declared_bytes,pending?.declared_sha256);
   if(!alive.current)return;
   const request:ReservationInput=pending||{tenant_id:tenant,plan_id:planId,request_key:crypto.randomUUID(),kind,evidence_ref:ref.trim(),declared_bytes:selectedFile.size,declared_sha256:digest};
   if(request.declared_bytes!==selectedFile.size)throw Error();setPending(request);
   const {data,error}=await vaultClient.from('uni_franchise_documents').insert(request).select('*').single();
   if(error||!validReservation(data,tenant,planId)||!matchesReservation(data,request,uid))throw Error();
   if(alive.current){setPending(null);setSelectedId(data.id);setRef('');clearReservation();clearFile();setNotice('Reservation saved. Choose the same PDF in the selected reservation to upload. No file has been uploaded yet.');}
  },'Reservation not confirmed or invalid PDF. Refresh before retrying; matching reservations are recovered from history.');
 }
 async function upload(){
  if(!selected||!canUpload||!uploadFile)return;
  const r=selected.document,chosenFile=uploadFile;
  await run(async()=>{
   await pdfFingerprint(chosenFile,r.declared_bytes,r.declared_sha256);
   if(!alive.current)return;
   const {data,error}=await vaultClient.storage.from(VAULT_BUCKET).upload(r.object_path,chosenFile,{contentType:'application/pdf',upsert:false,cacheControl:'0'});
   if(error||data?.path!==r.object_path)throw Error();
   if(alive.current){clearFile();setNotice('Upload acknowledged. Confirm the stored submission to send it to quarantine for a trusted scan.');}
  },'Upload not confirmed. Do not create another reservation. Try confirming the stored file; if no object exists, retry the same reserved upload.');
 }
 async function submitStored(){
  if(!selected||!canUpload)return;
  const expected=scope(selected);
  await run(async()=>{
   const {data,error}=await vaultClient.from('uni_franchise_document_submissions').insert(expected).select('*').single();
   if(error||!data||data.tenant_id!==tenant||data.plan_id!==expected.plan_id||data.document_id!==expected.document_id||data.created_by!==uid)throw Error();
   if(alive.current){clearFile();setNotice('Stored submission confirmed. File remains quarantined until a trusted security scanner attests the immutable object version.');}
  },'Stored submission not confirmed. Check the refreshed record; the server requires the actual matching stored PDF.');
 }
 async function download(){
  if(!selected||!canRead)return;
  const r=selected.document;
  await run(async()=>{
   // Use authenticated download instead of a signed/public URL. The storage
   // policy checks the current session, scan version and withdrawal on every request.
   const {data,error}=await vaultClient.storage.from(VAULT_BUCKET).download(r.object_path);
   if(error||!data)throw Error();
   await pdfFingerprint(data,r.declared_bytes,r.declared_sha256);
   if(!alive.current)return;
   const url=URL.createObjectURL(data),a=document.createElement('a');
   a.href=url;a.download='franchise-evidence-'+r.id+'.pdf';a.rel='noopener noreferrer';
   document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
   setNotice('Authenticated download completed. Handle the file according to the approved retention procedure.');
  },'Download denied or not confirmed. Refresh; a changed object version, withdrawn evidence or expired gate requires operator review.',false);
 }
 async function review(e:React.FormEvent){
  e.preventDefault();if(!selected||!canReview||!vaultRef(actionRef.trim()))return;
  const expected:ReviewInput={...scope(selected),decision,review_ref:actionRef.trim()};
  await run(async()=>{
   const {data,error}=await vaultClient.from('uni_franchise_document_reviews').insert(expected).select('*').single();
   if(error||!data||data.tenant_id!==tenant||data.plan_id!==expected.plan_id||data.document_id!==expected.document_id||data.reviewed_by!==uid||data.decision!==expected.decision||data.review_ref!==expected.review_ref)throw Error();
   if(alive.current){setActionRef('');setNotice('Independent review recorded. This does not verify an identity provider result, sign a contract or activate a centre.');}
  },'Review not confirmed. Refresh the immutable history before retrying.');
 }
 async function withdraw(){
  if(!selected||selected.withdrawal||!confirmWithdraw||!vaultRef(withdrawalRef.trim()))return;
  const expected:WithdrawalInput={...scope(selected),evidence_ref:withdrawalRef.trim()};
  await run(async()=>{
   const {data,error}=await vaultClient.from('uni_franchise_document_withdrawals').insert(expected).select('*').single();
   if(error||!data||data.tenant_id!==tenant||data.plan_id!==expected.plan_id||data.document_id!==expected.document_id||data.created_by!==uid||data.evidence_ref!==expected.evidence_ref)throw Error();
   if(alive.current){setActionRef('');setConfirmWithdraw(false);clearFile();setNotice('Withdrawal recorded. New browser reads are blocked; deletion and already-downloaded copies require separate authorised retention handling.');}
  },'Withdrawal not confirmed. Refresh and check the recorded state before relying on access restriction.');
 }
 const reserved=records?.filter(r=>vaultStage(r)==='reserved').length||0;
 const quarantine=records?.filter(r=>['awaiting_security_review','quarantined'].includes(vaultStage(r))).length||0;
 return <div className="space-y-4 border-t pt-4">
  <p className="text-sm">Use only required PDF evidence (up to 10 MB). The application stores no original filename or CNIC in the metadata. A scoped SHA-256 fingerprint binds the selected PDF to the reservation and scanner evidence. A file header check is not malware detection. Only an independent, trusted scanner may attest the stored version. Do not upload actual identity material before the approved privacy, security and retention processes are in place.</p>
  <Button type="button" variant="outline" disabled={loading||busy} onClick={()=>setRefresh(v=>v+1)}>Refresh evidence status</Button>
  {loading&&<p role="status">Verifying the centre evidence gate…</p>}{error&&<p role="alert">{error}</p>}{notice&&<p role="status">{notice}</p>}
  {!loading&&!error&&!gate&&<p role="status" className="rounded-lg border p-3 text-sm">This centre's private evidence gate is closed or expired. The managed operator must record valid security and retention acceptance. No storage request has been sent.</p>}
  {gate&&!loading&&!error&&records&&<>
   <div className="grid gap-2 sm:grid-cols-3">{[['Recorded evidence',records.length],['Open reservations',reserved],['Quarantine',quarantine]].map(([label,value])=><div key={label} className="rounded-lg border bg-background p-3"><p className="text-xs text-muted-foreground">{label}</p><p className="text-xl font-semibold tabular-nums">{value}</p></div>)}</div>
   {!hq&&<form className="rounded-lg border p-4 space-y-3" onSubmit={reserve}><h4 className="font-semibold">Reserve a private PDF upload</h4><fieldset disabled={busy||!!pending} className="grid gap-3 sm:grid-cols-2">
    <label className="text-sm font-medium">Evidence category<select className={field} value={kind} onChange={e=>setKind(e.target.value as EvidenceKind)}>{evidenceKinds.map(k=><option key={k} value={k}>{evidenceKindLabels[k]}</option>)}</select></label>
    <label className="text-sm font-medium">Opaque reference<Input className="mt-1" maxLength={100} required value={ref} onChange={e=>setRef(e.target.value)}/></label>
   </fieldset><label className="block text-sm font-medium">PDF for reservation<Input ref={reserveInput} className="mt-1" type="file" accept="application/pdf,.pdf" disabled={busy} onChange={e=>setReservationFile(e.target.files?.[0]||null)}/></label>
   <p className="text-xs text-muted-foreground">Reservations are valid for 24 hours. The uploaded file must match the reserved SHA-256 fingerprint, not only its size. Up to ten reservations per centre user per day.</p><Button type="submit" disabled={!ready||!reservationFile||reservationFile.size>MAX_VAULT_BYTES||(!pending&&!vaultRef(ref.trim()))}>{pending?'Retry identical reservation':'Reserve upload'}</Button>{pending&&<Button type="button" variant="outline" className="ml-2" disabled={!ready} onClick={()=>{setPending(null);clearReservation();setNotice('Check the refreshed reservation history before creating a replacement.');}}>Return to form</Button>}</form>}
   <label className="block text-sm font-medium">Evidence records<select className={field} disabled={busy} value={selectedId} onChange={e=>choose(e.target.value)}><option value="">Select a record</option>{records.map(r=><option key={r.document.id} value={r.document.id}>{evidenceKindLabels[r.document.kind]} · {r.document.evidence_ref} · {labels[vaultStage(r)]}{r.document.plan_id!==planId?' · historical plan':''}</option>)}</select></label>
   {selected&&<article className="rounded-lg border p-4 space-y-3"><h4 className="flex items-center gap-2 font-semibold"><FileCheck2 className="size-4" aria-hidden="true"/>{evidenceKindLabels[selected.document.kind]}</h4><p className="text-sm font-medium">{labels[vaultStage(selected)]}</p><p className="text-sm break-all">Reference: {selected.document.evidence_ref} · {selected.document.declared_bytes.toLocaleString()} bytes{selected.document.plan_id!==planId?' · Historical plan':''}</p>
    {selected.scan&&<p className="text-xs text-muted-foreground break-all">Recorded security review: {selected.scan.scan_ref} · the server rechecks the current stored version on download</p>}{selected.review&&<p className="text-xs text-muted-foreground break-all">HQ review reference: {selected.review.review_ref}</p>}
    {canUpload&&<div className="space-y-3 border-t pt-3"><label className="block text-sm font-medium">Matching reserved PDF<Input key={selected.document.id} ref={uploadInput} type="file" className="mt-1" accept="application/pdf,.pdf" disabled={busy} onChange={e=>setUploadFile(e.target.files?.[0]||null)}/></label><div className="flex flex-wrap gap-2"><Button type="button" disabled={!ready||!uploadFile||uploadFile.size!==selected.document.declared_bytes} onClick={()=>void upload()}><Upload className="mr-2 size-4" aria-hidden="true"/>Upload to quarantine</Button><Button type="button" variant="outline" disabled={!ready} onClick={()=>void submitStored()}>Confirm stored submission</Button></div></div>}
    {canRead&&<Button type="button" variant="outline" disabled={!ready} onClick={()=>void download()}>Download attested PDF</Button>}
    {canReview&&<form className="space-y-3 border-t pt-3" onSubmit={review}><h5 className="font-semibold">Independent HQ planning review</h5><label className="block text-sm font-medium">Decision<select className={field} disabled={busy} value={decision} onChange={e=>setDecision(e.target.value as ReviewInput['decision'])}><option value="accepted_for_planning">Accept evidence for planning</option><option value="changes_requested">Request replacement</option></select></label><label className="block text-sm font-medium">Review evidence reference<Input className="mt-1" disabled={busy} required maxLength={100} value={actionRef} onChange={e=>setActionRef(e.target.value)}/></label><Button type="submit" disabled={!ready||!vaultRef(actionRef.trim())}>Record independent review</Button></form>}
    {!selected.withdrawal&&<div className="space-y-2 border-t pt-3"><label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1" disabled={busy} checked={confirmWithdraw} onChange={e=>setConfirmWithdraw(e.target.checked)}/>Withdraw this evidence and prevent future browser access. This does not delete the file.</label>{confirmWithdraw&&<><label className="block text-sm font-medium">Withdrawal reference<Input className="mt-1" disabled={busy} maxLength={100} value={withdrawalRef} onChange={e=>setWithdrawalRef(e.target.value)}/></label><Button type="button" variant="outline" disabled={!ready||!vaultRef(withdrawalRef.trim())} onClick={()=>void withdraw()}>Record withdrawal</Button></>}</div>}
   </article>}
  </>}
 </div>;
}
