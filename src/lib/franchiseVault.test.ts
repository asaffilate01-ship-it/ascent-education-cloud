// @vitest-environment node
import {describe,it,expect,afterEach,vi} from 'vitest';
import {vaultEnabled,vaultPath,validReservation,matchesReservation,parseVault,vaultStage,verifyPdf,pdfFingerprint,MAX_VAULT_BYTES,type Reservation,type Submission,type Scan,type Review,type Withdrawal} from './franchiseVault';
const id=(n:number)=>'dd000000-0000-4000-8000-'+String(n).padStart(12,'0');
const tenant=id(1),plan=id(2),owner=id(3),hq=id(4),doc=id(5),request=id(6);
const d:Reservation={id:doc,tenant_id:tenant,plan_id:plan,request_key:request,kind:'operator_identity',evidence_ref:'evidence-ref',declared_bytes:100,declared_sha256:'a'.repeat(64),object_path:vaultPath(tenant,plan,doc),created_by:owner,created_at:'2026-12-10T10:00:00Z'};
const s:Submission={id:id(7),tenant_id:tenant,plan_id:plan,document_id:doc,created_by:owner,created_at:'2026-12-10T11:00:00Z'};
const c:Scan={id:id(8),tenant_id:tenant,plan_id:plan,document_id:doc,submission_id:s.id,object_version:'v1',content_sha256:d.declared_sha256,result:'clean',scan_ref:'scanner-ref',scanned_at:'2026-12-10T12:00:00Z'};
const r:Review={id:id(9),tenant_id:tenant,plan_id:plan,document_id:doc,decision:'accepted_for_planning',review_ref:'hq-ref',reviewed_by:hq,reviewed_at:'2026-12-10T13:00:00Z'};
const w:Withdrawal={id:id(10),tenant_id:tenant,plan_id:plan,document_id:doc,evidence_ref:'withdraw-ref',created_by:owner,created_at:'2026-12-10T14:00:00Z'};
afterEach(()=>vi.unstubAllEnvs());
describe('franchise private evidence intake',()=>{
 it('requires all three explicit browser prerequisites',()=>{
  vi.stubEnv('VITE_UNIPATHWAY_FRANCHISE_DOCUMENTS_ENABLED','true');vi.stubEnv('VITE_UNIPATHWAY_FRANCHISE_MANAGEMENT_ENABLED','true');vi.stubEnv('VITE_UNIPATHWAY_INSTITUTIONAL_AUTH_ENABLED','false');expect(vaultEnabled()).toBe(false);
  vi.stubEnv('VITE_UNIPATHWAY_INSTITUTIONAL_AUTH_ENABLED','true');expect(vaultEnabled()).toBe(true);
  vi.stubEnv('VITE_UNIPATHWAY_FRANCHISE_DOCUMENTS_ENABLED','TRUE');expect(vaultEnabled()).toBe(false);
 });
 it('uses only exact generated private paths and reservation payloads',()=>{
  expect(validReservation(d,tenant,plan)).toBe(true);
  expect(matchesReservation(d,d,owner)).toBe(true);
  expect(matchesReservation(d,{...d,declared_bytes:101},owner)).toBe(false);
  expect(matchesReservation(d,{...d,declared_sha256:'b'.repeat(64)},owner)).toBe(false);
  expect(validReservation({...d,declared_sha256:'not-a-digest'},tenant,plan)).toBe(false);
  for(const bad of [{...d,object_path:'https://public.example/document.pdf'},{...d,object_path:vaultPath(id(99),plan,doc)},{...d,declared_bytes:MAX_VAULT_BYTES+1},{...d,filename:'passport.pdf'},{...d,request_key:'bad'}])expect(validReservation(bad,tenant,plan)).toBe(false);
 });
 it('checks bounded PDF headers but never asserts malware safety',async()=>{
  const good=new Blob(['%PDF-1.7'],{type:'application/pdf'});
  await expect(verifyPdf(good,good.size)).resolves.toBeUndefined();
  await expect(verifyPdf(good,good.size+1)).rejects.toThrow();
  await expect(verifyPdf(new Blob(['%PDF-1.7'],{type:'text/plain'}))).rejects.toThrow();
  await expect(verifyPdf(new Blob(['not a pdf'],{type:'application/pdf'}))).rejects.toThrow();
 });
 it('rejects same-size PDF substitutions using a real cryptographic digest',async()=>{
  const original=new Blob(['%PDF-1.7 A'],{type:'application/pdf'}),different=new Blob(['%PDF-1.7 B'],{type:'application/pdf'});
  expect(original.size).toBe(different.size);
  const digest=await pdfFingerprint(original);
  expect(digest).toMatch(/^[0-9a-f]{64}$/);
  await expect(pdfFingerprint(original,original.size,digest)).resolves.toBe(digest);
  await expect(pdfFingerprint(different,original.size,digest)).rejects.toThrow('PDF content differs');
 });
 it('keeps intake, scan, review and withdrawal distinct',()=>{
  const read=(sub:unknown=[],sc:unknown=[],review:unknown=[],withdraw:unknown=[])=>parseVault([d],sub,sc,review,withdraw,tenant,owner,false)[0];
  expect(vaultStage(read(),new Date('2026-12-10T20:00:00Z'))).toBe('reserved');
  expect(vaultStage(read(),new Date('2026-12-11T10:00:00Z'))).toBe('expired');
  expect(vaultStage(read([s]))).toBe('awaiting_security_review');
  expect(vaultStage(read([s],[{...c,result:'quarantined'}]))).toBe('quarantined');
  expect(vaultStage(read([s],[c]))).toBe('awaiting_hq_review');
  expect(vaultStage(read([s],[c],[r]))).toBe('accepted_for_planning');
  expect(vaultStage(read([s],[c],[r],[w]))).toBe('withdrawn');
  expect(()=>read([s],[],[r])).toThrow();
  expect(()=>read([s],[{...c,submission_id:id(99)}],[r])).toThrow();
  expect(()=>read([s],[{...c,content_sha256:'b'.repeat(64)}])).toThrow();
  expect(vaultStage(read([s],[{...c,content_sha256:'b'.repeat(64),result:'quarantined'}]))).toBe('quarantined');
  expect(()=>read([s],[c],[{...r,reviewed_by:owner}])).toThrow();
  expect(()=>read([s],[c],[r,r])).toThrow();
  expect(()=>parseVault([d],[s],[c],[r],[],tenant,id(99),false)).toThrow();
  expect(parseVault([d],[s],[c],[r],[],tenant,hq,true)).toHaveLength(1);
 });
});
