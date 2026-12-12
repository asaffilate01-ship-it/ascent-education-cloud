// Server-only, one bounded run. Never import into the browser or CI with live credentials.
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,isAbsolute} from 'node:path';
import {randomUUID} from 'node:crypto';
import {parseScanQueue,boundedPdfBytes,inspectPdf,validScanReceipt,SCAN_BUCKET} from './lib/franchise-vault-scanner.mjs';
const runProcess=promisify(execFile);
async function main(){
 if(process.argv.length!==3||process.argv[2]!=='--scan-once'||process.env.UNI_FRANCHISE_SCANNER_ENABLED!=='true')throw Error('scanner_disabled');
 const {SUPABASE_URL,SUPABASE_SERVICE_ROLE_KEY,UNIPATHWAY_TENANT_ID,UNI_FRANCHISE_CLAMSCAN}=process.env;
 if(!SUPABASE_URL||!SUPABASE_SERVICE_ROLE_KEY||!UNIPATHWAY_TENANT_ID||!UNI_FRANCHISE_CLAMSCAN||!isAbsolute(UNI_FRANCHISE_CLAMSCAN))throw Error('scanner_configuration');
 const url=new URL(SUPABASE_URL);
 if(url.protocol!=='https:'||url.username||url.password||url.pathname!=='/'||url.search||url.hash)throw Error('scanner_configuration');
 const tenant=UNIPATHWAY_TENANT_ID,limit=5;
 // Validate tenant before contacting the configured backend.
 parseScanQueue({version:'uni-franchise-scan-queue-v1',tenant_id:tenant,items:[]},tenant,limit);
 const headers={apikey:SUPABASE_SERVICE_ROLE_KEY,Authorization:'Bearer '+SUPABASE_SERVICE_ROLE_KEY};
 const request=(path,options={})=>fetch(url.origin+path,{...options,redirect:'error',signal:AbortSignal.timeout(60000),headers:{...headers,...options.headers}});
 const rpc=async(name,body)=>{
  const r=await request('/rest/v1/rpc/'+name,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
  if(!r.ok)throw Error('scanner_rpc_unavailable');
  return r.json();
 };
 const scan=async bytes=>{
  const folder=await mkdtemp(join(tmpdir(),'uni-private-scan-'));
  try{
   const file=join(folder,'evidence.pdf');await writeFile(file,bytes,{mode:0o600,flag:'wx'});
   // Approved supported ClamAV installation and freshly maintained database
   // required. Run in an isolated low-privilege host with restricted egress.
   // No application credential is inherited by the scanner subprocess.
   const options={timeout:120000,maxBuffer:64*1024,windowsHide:true,cwd:folder,env:{PATH:'/usr/bin:/bin',HOME:folder,TMPDIR:folder,LC_ALL:'C'}};
   const args=['--no-summary','--official-db-only=yes','--bytecode-unsigned=no','--disable-cache','--scan-pdf=yes','--alert-encrypted=yes','--alert-exceeds-max=yes','--max-filesize=10M','--max-scansize=100M','--max-scantime=0','--fail-if-cvd-older-than=2','--tempdir='+folder,file];
   try{
    const {stdout,stderr}=await runProcess(UNI_FRANCHISE_CLAMSCAN,args,options);
    if(stderr.trim()||stdout.trim()!==file+': OK')throw Error('scanner_unverified');
    return 'clean';
   }catch(error){
    if(error?.code===1&&!error.killed&&typeof error.stdout==='string'&&error.stdout.includes(file+': ')&&/ FOUND\s*$/.test(error.stdout)&&!String(error.stderr||'').trim())return 'quarantined';
    throw Error('scanner_unverified');
   }
  }finally{await rm(folder,{recursive:true,force:true})}
 };
 const items=parseScanQueue(await rpc('get_uni_franchise_scan_queue',{p_tenant:tenant,p_limit:limit}),tenant,limit);
 let clean=0,quarantined=0,unconfirmed=0;
 for(const item of items){
  let bytes;
  try{
   // Recheck scope, gate, withdrawal and version immediately before each
   // service-role download. The final attestation independently rechecks them.
   const current=parseScanQueue(await rpc('get_uni_franchise_scan_queue',{p_tenant:tenant,p_limit:limit}),tenant,limit);
   if(!current.some(row=>Object.entries(item).every(([key,value])=>row[key]===value)))throw Error('scan_item_changed');
   const response=await request('/storage/v1/object/authenticated/'+SCAN_BUCKET+'/'+item.object_path);
   bytes=await boundedPdfBytes(response,item.declared_bytes);
   const verdict=await inspectPdf(item,bytes,scan);
   const receipt=await rpc('record_uni_franchise_scan',{p_tenant:tenant,p_plan:item.plan_id,p_document:item.document_id,p_submission:item.submission_id,p_version:item.object_version,p_digest:verdict.contentSha256,p_result:verdict.result,p_ref:(verdict.contentSha256===item.declared_sha256&&bytes.subarray(0,5).toString('ascii')==='%PDF-'?'clamav:':'content-mismatch:')+randomUUID()});
   if(!validScanReceipt(receipt,item,verdict.result))throw Error('scanner_receipt_unverified');
   if(verdict.result==='clean')clean++;else quarantined++;
  }catch{unconfirmed++}finally{bytes?.fill(0)}
 }
 // Aggregate counts only. No path, filename, identity, digest, provider
 // response, key, document text or scanner output is printed.
 console.log(JSON.stringify({kind:'franchise_scan_batch',checked:items.length,clean,quarantined,unconfirmed}));
 if(unconfirmed)process.exitCode=1;
}
main().catch(()=>{console.error('Franchise scanner withheld: configuration, gate or verified backend unavailable.');process.exitCode=1});
