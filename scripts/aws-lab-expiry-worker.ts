// Trusted external scheduler command. Not an HTTP endpoint; no browser inputs.
import {createClient} from 'https://esm.sh/@supabase/supabase-js@2';
import {AppStreamClient,DescribeFleetsCommand,DescribeSessionsCommand,ExpireSessionCommand} from 'npm:@aws-sdk/client-appstream';
import {readCleanupClaim,reconcileOwnedStreams,type CleanupScope} from '../supabase/functions/_shared/aws-lab-cleanup.ts';
import {validLabId} from '../supabase/functions/_shared/managed-lab-launch.ts';
const get=(key:string)=>Deno.env.get(key)||'';
async function main(){
 if(get('AWS_LAB_LIFECYCLE_ENABLED')!=='true'||get('AWS_LAB_CLEANUP_ENABLED')!=='true'||get('AWS_LAB_DEDICATED_FLEET_CONFIRMED')!=='true')throw Error('AWS cleanup disabled or fleet isolation not confirmed');
 const scope:CleanupScope={tenant_id:get('AWS_LAB_TENANT_ID'),region:get('AWS_REGION'),stack_name:get('AWS_LAB_STACK_NAME'),fleet_name:get('AWS_LAB_FLEET_NAME')};
 const url=new URL(get('SUPABASE_URL')),key=get('SUPABASE_SERVICE_ROLE_KEY');
 if(!validLabId(scope.tenant_id)||!/^[a-z0-9-]{2,40}$/.test(scope.region)||![scope.stack_name,scope.fleet_name].every(v=>/^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,100}$/.test(v))||url.protocol!=='https:'||url.username||url.password||url.pathname!=='/'||url.search||url.hash||!key)throw Error('Cleanup configuration incomplete');
 const db=createClient(url.origin,key,{auth:{persistSession:false,autoRefreshToken:false},global:{fetch:(input,init)=>fetch(input,{...init,signal:AbortSignal.timeout(12000)})}});
 const client=new AppStreamClient({region:scope.region,maxAttempts:2});
 const started=Date.now();let checked=0,errors=0;
 const report=async(healthy:boolean)=>{const r=await db.rpc('report_uni_aws_worker_health',{p_tenant:scope.tenant_id,p_region:scope.region,p_stack:scope.stack_name,p_fleet:scope.fleet_name,p_healthy:healthy});if(r.error||r.data!==true)throw Error('Worker health receipt unavailable');};
 try{
  for(let n=0;n<5&&Date.now()-started<90000;n++){
   const r=await db.rpc('claim_uni_aws_lab_cleanup',{p_tenant:scope.tenant_id,p_region:scope.region,p_stack:scope.stack_name,p_fleet:scope.fleet_name});
   if(r.error)throw Error('Cleanup claim unavailable');if(r.data===null)break;
   const claim=readCleanupClaim(r.data,scope);
   let result:'empty'|'pending'|'error'='error';
   try{
    const signal=AbortSignal.timeout(30000);
    result=await reconcileOwnedStreams(claim,async token=>client.send(new DescribeSessionsCommand({FleetName:scope.fleet_name,StackName:scope.stack_name,UserId:claim.provider_user,AuthenticationType:'API',Limit:50,NextToken:token}),{abortSignal:signal}),async id=>{await client.send(new ExpireSessionCommand({SessionId:id}),{abortSignal:signal});});
   }catch{errors++;}
   const done=await db.rpc('finish_uni_aws_lab_cleanup',{p_session:claim.session_id,p_tenant:scope.tenant_id,p_lease:claim.lease,p_result:result});
   if(done.error||!['pending','verified_absent'].includes(done.data))throw Error('Cleanup receipt could not be confirmed');
   checked++;
  }
  // Probe the configured fleet even if the queue was empty. Do cleanup first: a
  // stopped/unavailable fleet must not prevent attempts from being reconciled.
  const probe=await client.send(new DescribeFleetsCommand({Names:[scope.fleet_name]}),{abortSignal:AbortSignal.timeout(12000)});
  const healthy=errors===0&&probe.Fleets?.length===1&&probe.Fleets[0].Name===scope.fleet_name&&probe.Fleets[0].State==='RUNNING';
  await report(healthy);if(!healthy)Deno.exitCode=1;
 }catch(e){try{await report(false);}catch{/* Previous successful heartbeat expires independently. */}throw e;}finally{client.destroy();}
 console.log(JSON.stringify({checked,errors,mode:'aws-attempt-expiry',note:'No billing or fleet shutdown certification'}));
 if(errors)Deno.exitCode=1;
}
if(import.meta.main){try{await main();}catch{console.error('AWS cleanup unavailable; inspect authorised operator configuration and retry.');Deno.exitCode=1;}}
