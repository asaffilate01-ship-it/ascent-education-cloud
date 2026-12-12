import {createHash} from 'node:crypto';
export const MAX_SCAN_BYTES=10*1024*1024;
export const SCAN_BUCKET='uni-franchise-evidence';
const uuid=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(v);
const digest=v=>typeof v==='string'&&/^[0-9a-f]{64}$/.test(v);
const exact=(v,keys)=>!!v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const keys=['tenant_id','plan_id','document_id','submission_id','object_path','declared_bytes','declared_sha256','object_version'];
export function parseScanQueue(raw,tenant,limit){
 if(!uuid(tenant)||!Number.isInteger(limit)||limit<1||limit>10||!exact(raw,['version','tenant_id','items'])||raw.version!=='uni-franchise-scan-queue-v1'||raw.tenant_id!==tenant||!Array.isArray(raw.items)||raw.items.length>limit)throw Error('invalid_scan_queue');
 const seen=new Set();
 for(const row of raw.items){
  if(!exact(row,keys)||row.tenant_id!==tenant||!uuid(row.plan_id)||!uuid(row.document_id)||!uuid(row.submission_id)||seen.has(row.document_id)||row.object_path!==tenant+'/'+row.plan_id+'/'+row.document_id+'.pdf'||!Number.isInteger(row.declared_bytes)||row.declared_bytes<5||row.declared_bytes>MAX_SCAN_BYTES||!digest(row.declared_sha256)||typeof row.object_version!=='string'||row.object_version.length<1||row.object_version.length>200)throw Error('invalid_scan_item');
  seen.add(row.document_id);
 }
 return raw.items;
}
export async function boundedPdfBytes(response,expected){
 if(!response.ok||!response.body||!Number.isInteger(expected)||expected<5||expected>MAX_SCAN_BYTES)throw Error('download_unverified');
 const mime=response.headers.get('content-type')?.split(';')[0].trim().toLowerCase();
 if(mime!=='application/pdf')throw Error('download_type');
 const length=response.headers.get('content-length');
 if(length!==null&&(!/^\d+$/.test(length)||Number(length)!==expected))throw Error('download_size');
 const reader=response.body.getReader(),chunks=[];let size=0;
 try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>expected||size>MAX_SCAN_BYTES){await reader.cancel();throw Error('download_size')}chunks.push(Buffer.from(value))}}
 finally{reader.releaseLock()}
 if(size!==expected)throw Error('download_size');
 return Buffer.concat(chunks,size);
}
// The injected engine must actually scan these exact bytes. Engine error,
// timeout, skipped file or unknown verdict never creates a clean attestation.
export async function inspectPdf(item,bytes,scan){
 if(!Buffer.isBuffer(bytes)||bytes.length!==item.declared_bytes||bytes.length>MAX_SCAN_BYTES)throw Error('download_size');
 const contentSha256=createHash('sha256').update(bytes).digest('hex');
 if(contentSha256!==item.declared_sha256||bytes.subarray(0,5).toString('ascii')!=='%PDF-')return {result:'quarantined',contentSha256};
 const verdict=await scan(bytes);
 if(verdict!=='clean'&&verdict!=='quarantined')throw Error('scanner_unverified');
 // Guard against a scanner adapter modifying its input.
 if(createHash('sha256').update(bytes).digest('hex')!==contentSha256)throw Error('scanner_changed_input');
 return {result:verdict,contentSha256};
}
export function validScanReceipt(value,item,result){
 return exact(value,['id','document_id','result','recorded'])&&uuid(value.id)&&value.document_id===item.document_id&&value.result===result&&typeof value.recorded==='boolean';
}
