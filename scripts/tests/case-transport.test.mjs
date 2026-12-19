import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID,randomBytes} from 'node:crypto';
import {deliverCaseMail} from '../lib/case-transport.mjs';
import {transport} from '../../supabase/functions/unipathway-case-transport/handler.ts';
const account={address:'jobs@unipathway.pk',password:'fixture',provider:'fasthosts'};
const env={UNIPATHWAY_CASE_SEND_ENABLED:'true',UNIPATHWAY_CASE_SEND_SECRET:randomBytes(32).toString('hex')};
const config={...env,SUPABASE_URL:'https://sthrhcmjypwuorlbscfw.supabase.co',SUPABASE_SERVICE_ROLE_KEY:'backend-only'};
const job={id:randomUUID(),sender:account.address,recipient:'example@example.invalid',subject:'Interview',body:'Fixture'};
function fixture(options={}){
 const states=[],sent=[];
 function smtp(settings){
 assert.equal(settings.host,'smtp.livemail.co.uk');assert.equal(settings.port,465);assert.equal(settings.secure,true);
 return {sendMail:async msg=>{sent.push(msg);if(options.fail)throw Error('timeout');return {accepted:[job.recipient],rejected:[]}},close(){}};
 }
 const send=(url,init)=>{
 if(options.tamper)init.body+=' ';
 return transport(new Request(url,init),k=>config[k],async(target,req)=>{
 assert.ok(target.endsWith('/rpc/uni_case_transport'));
 const args=JSON.parse(req.body);states.push(args.p_action);
 return Response.json(args.p_action==='claim_documents'?{...job,...options.job}:{recorded:true});
 });
 };
 return {states,sent,run:(e=env)=>deliverCaseMail(account,e,smtp,send)};
}
test('disabled by default, requires independent signing key',async()=>{
 const f=fixture();await f.run({});await assert.rejects(()=>f.run({...env,UNIPATHWAY_ARCHIVE_SECRET:env.UNIPATHWAY_CASE_SEND_SECRET}));assert.equal(f.states.length,0);
});
test('signed claim and SMTP acceptance with the assigned account',async()=>{
 const f=fixture();await f.run();assert.deepEqual(f.states,['claim_documents','accepted']);assert.equal(f.sent[0].from,account.address);assert.equal(f.sent[0].disableFileAccess,true);
});
test('failed SMTP is uncertain and never retried in the same operation',async()=>{
 const f=fixture({fail:true});await assert.rejects(()=>f.run());assert.deepEqual(f.states,['claim_documents','unknown']);assert.equal(f.sent.length,1);
});
test('modified request, wrong sender and recipient injection cannot send',async()=>{
 for(const f of [fixture({tamper:true}),fixture({job:{sender:'admin@unipathway.pk'}}),fixture({job:{recipient:'x@example.org,b@example.org'}})]){
 await assert.rejects(()=>f.run());assert.equal(f.sent.length,0);
 }
});
test('one validated buffer, no paths or remote content',async()=>{
 const data=Buffer.from('%PDF-fixture').toString('base64');
 const f=fixture({job:{enclosure:{name:'File.pdf',data}}});await f.run();
 assert.equal(f.sent[0].attachments[0].content.toString(),'%PDF-fixture');
 for(const enclosure of [{name:'../File.pdf',data},{name:'File.png',data},{name:'File.pdf',data:'invalid'}]){
 const bad=fixture({job:{enclosure}});await assert.rejects(()=>bad.run());assert.equal(bad.sent.length,0);
 }
});
