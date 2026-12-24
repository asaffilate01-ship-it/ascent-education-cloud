import assert from 'node:assert/strict';
import ts from 'typescript';
import {readFileSync,readdirSync} from 'node:fs';
let checks=0;
let assignedCentre='centre',role='lecturer',configured=true,allowed=true,calls=[];
const env={SUPABASE_URL:'https://test.invalid',SUPABASE_ANON_KEY:'test',SUPABASE_SERVICE_ROLE_KEY:'test',OMNIQORA_AI_URL:'https://omniqora.invalid/complete',OMNIQORA_AI_TOKEN:'x'.repeat(32),OMNIQORA_AI_TENANT_ID:'centre'};
const scoped={from(table){const query={select(){return this},eq(){return this},single:async()=>({data:{tenant_id:'centre'}}),then(resolve){resolve({data:[{role,tenant_id:assignedCentre}]})}};return query},rpc:async()=>({data:{allowed}})};
// Exercise the production policy modules. Keep all provider and database I/O synthetic.
const source=['omniqora-policy','omniqora-model-policy','omniqora']
  .map(name=>readFileSync('supabase/functions/_shared/'+name+'.ts','utf8').replace(/^import .*;$/gm,''))
  .join('\n');
const js=ts.transpile(source,{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022});
const exports={};new Function('exports','createClient','authenticateRequest','tutorEndpoint','Deno','fetch',js)(exports,()=>scoped,async()=>({userId:'learner',claims:{}}),x=>x,{env:{get:key=>configured?env[key]:key.startsWith('OMNIQORA')?undefined:env[key]}},async(url,init)=>{calls.push({url,init});return new Response(JSON.stringify({reply:'Test response'}))});
const req=new Request('https://app.invalid',{headers:{Authorization:'Bearer test'}});
const input={body:JSON.stringify({model:'forbidden-provider',messages:[{role:'user',content:'Help'}]})};
configured=false;await assert.rejects(()=>exports.omniqoraCompletion(req,'ai-course-builder',input),e=>e.status===503);assert.equal(calls.length,0);checks++;
configured=true;role='student';await assert.rejects(()=>exports.omniqoraCompletion(req,'ai-course-builder',input),e=>e.status===403);assert.equal(calls.length,0);checks++;
role='lecturer';assignedCentre='different';
await assert.rejects(()=>exports.omniqoraCompletion(req,'ai-course-builder',input),e=>e.status===403);
assert.equal(calls.length,0);checks++;
assignedCentre='centre';
await assert.rejects(()=>exports.omniqoraCompletion(req,'ai-course-builder',{body:JSON.stringify({messages:[],temperature:99})}),e=>e.status===400);
assert.equal(calls.length,0);checks++;
allowed=false;await assert.rejects(()=>exports.omniqoraCompletion(req,'ai-course-builder',input),e=>e.status===429);assert.equal(calls.length,0);checks++;
allowed=true;const result=await exports.omniqoraCompletion(req,'ai-course-builder',input);assert.equal((await result.json()).choices[0].message.content,'Test response');checks++;
const payload=JSON.parse(calls[0].init.body);assert.equal(payload.tenantId,'centre');assert.equal(payload.userId,'learner');assert.equal(payload.model,undefined);assert.equal(calls[0].init.redirect,'error');checks++;
// Only these separately consented services have a direct route. A provider key
// alone must never allow audio, transcripts or coaching prompts to leave the app.
const optional = new Map([
  ['interactive-lab-transcribe', ['UNIPATHWAY_LAB_SPEECH_ENABLED','https://ai.gateway.lovable.dev/v1/audio/transcriptions']],
  ['unipathway-ielts-transcript-coach', ['IELTS_TRANSCRIPT_COACH_ENABLED','https://api.openai.com/v1/responses']],
  ['interactive-lab-coach', ['UNIPATHWAY_LAB_COACH_ENABLED',null]],
]);
for(const [name,[flag]] of optional) {
  const src=readFileSync('supabase/functions/'+name+'/index.ts','utf8');
  const code=ts.transpile(src,{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022});
  for(const active of [undefined,'false','1']) {
    let handler;
    const runtime={env:{get:key=>key===flag?active:'synthetic-key'},serve:fn=>{handler=fn}};
    const unexpected=()=>assert.fail(name+' contacted a service while off');
    new Function('exports','require','Deno','fetch',code)({},()=>({corsHeaders:{},authenticateRequest:unexpected,createClient:unexpected}),runtime,unexpected);
    const request=new Request('https://example.invalid',{method:'POST',body:'synthetic'});
    const res=await handler(request);
    assert.equal(res.status,503,name);assert.equal(request.bodyUsed,false);checks++;
  }
}
for(const dir of readdirSync('supabase/functions',{withFileTypes:true}).filter(x=>x.isDirectory()&&x.name!=='_shared')){
 try{const code=readFileSync(`supabase/functions/${dir.name}/index.ts`,'utf8');assert.ok(!/ai\.gateway\.lovable\.dev|api\.openai\.com|api\.anthropic\.com/.test(code.replace(optional.get(dir.name)?.[1] || 'NO_ALLOWED_ENDPOINT','')),dir.name+' provider bypass');}catch(e){if(e.code!=='ENOENT')throw e;}
}checks++;
console.log(`Omniqora connector: ${checks} configuration, authorization, allowance, identity and provider-routing checks passed`);
