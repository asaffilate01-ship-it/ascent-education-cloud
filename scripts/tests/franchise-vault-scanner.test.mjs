import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {parseScanQueue,boundedPdfBytes,inspectPdf,validScanReceipt,MAX_SCAN_BYTES} from '../lib/franchise-vault-scanner.mjs';
const id=n=>'da000000-0000-4000-8000-'+String(n).padStart(12,'0');
const tenant=id(1),plan=id(2),document=id(3),submission=id(4),pdf=Buffer.from('%PDF-1.7 synthetic test');
const hash=b=>createHash('sha256').update(b).digest('hex');
const row={tenant_id:tenant,plan_id:plan,document_id:document,submission_id:submission,object_path:tenant+'/'+plan+'/'+document+'.pdf',declared_bytes:pdf.length,declared_sha256:hash(pdf),object_version:'test-v1'};
const queue=items=>({version:'uni-franchise-scan-queue-v1',tenant_id:tenant,items});
const response=(b,headers={})=>new Response(b,{headers:{'content-type':'application/pdf',...headers}});
test('accepts only exact bounded tenant queue and reserved path',()=>{
 assert.deepEqual(parseScanQueue(queue([row]),tenant,5),[row]);
 for(const bad of [queue([row,row]),queue([{...row,tenant_id:id(9)}]),queue([{...row,object_path:'https://foreign.invalid/evidence.pdf'}]),queue([{...row,declared_bytes:MAX_SCAN_BYTES+1}]),queue([{...row,declared_sha256:'bad'}]),queue([{...row,object_version:''}]),queue([{...row,filename:'private.pdf'}]),{...queue([]),tenant_id:id(9)}])assert.throws(()=>parseScanQueue(bad,tenant,5));
 assert.throws(()=>parseScanQueue(queue([row]),tenant,0));
});
test('rejects partial, excess, wrong media and unconfirmed downloads',async()=>{
 assert.deepEqual(await boundedPdfBytes(response(pdf),pdf.length),pdf);
 for(const bad of [response(pdf.subarray(0,-1)),response(Buffer.concat([pdf,Buffer.from('x')])),response(pdf,{'content-type':'text/html'}),response(pdf,{'content-length':'999'}),new Response(pdf,{status:403})])await assert.rejects(()=>boundedPdfBytes(bad,pdf.length));
});
test('exact reserved content must reach a successful real engine verdict',async()=>{
 let calls=0;const good=await inspectPdf(row,Buffer.from(pdf),async b=>{calls++;assert.deepEqual(b,pdf);return 'clean'});
 assert.equal(calls,1);assert.equal(good.result,'clean');assert.equal(good.contentSha256,hash(pdf));
 const bad=Buffer.from(pdf);bad[bad.length-1]^=1;
 const mismatch=await inspectPdf(row,bad,async()=>{throw Error('must not scan mismatched content')});
 assert.equal(mismatch.result,'quarantined');assert.equal(mismatch.contentSha256,hash(bad));
 const infected=await inspectPdf(row,Buffer.from(pdf),async()=> 'quarantined');assert.equal(infected.result,'quarantined');
 await assert.rejects(()=>inspectPdf(row,pdf,async()=>{throw Error('timeout')}));
 await assert.rejects(()=>inspectPdf(row,pdf,async()=> 'skipped'));
 await assert.rejects(()=>inspectPdf(row,Buffer.from(pdf),async b=>{b[0]=0;return 'clean'}));
});
test('only confirmed scope-bound receipt counts as recorded',()=>{
 const receipt={id:id(8),document_id:document,result:'clean',recorded:true};
 assert.equal(validScanReceipt(receipt,row,'clean'),true);
 assert.equal(validScanReceipt({...receipt,recorded:false},row,'clean'),true);
 assert.equal(validScanReceipt({...receipt,document_id:id(99)},row,'clean'),false);
 assert.equal(validScanReceipt({...receipt,result:'quarantined'},row,'clean'),false);
 assert.equal(validScanReceipt({...receipt,recorded:'true'},row,'clean'),false);
});
