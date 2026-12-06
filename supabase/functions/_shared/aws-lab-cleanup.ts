import {validLabId,awsStreamingUserId} from './managed-lab-launch.ts';
export type CleanupScope={tenant_id:string;region:string;stack_name:string;fleet_name:string};
export type CleanupClaim=CleanupScope&{session_id:string;provider_user:string;lease:string};
export function readCleanupClaim(value:unknown,scope:CleanupScope):CleanupClaim{
 if(!value||typeof value!=='object'||Array.isArray(value))throw Error('Invalid broker claim');
 const v=value as CleanupClaim;
 if(!validLabId(v.session_id)||!validLabId(v.lease)||v.tenant_id!==scope.tenant_id||v.region!==scope.region||v.stack_name!==scope.stack_name||v.fleet_name!==scope.fleet_name||v.provider_user!==awsStreamingUserId(v.session_id))throw Error('Broker scope mismatch');
 return v;
}
export type DescribePage={Sessions?:unknown[];NextToken?:string};
export async function listOwnedStreams(claim:CleanupClaim,describe:(token?:string)=>Promise<DescribePage>){
 const active:string[]=[];const seen=new Set<string>(),tokens=new Set<string>();let token:string|undefined;
 for(let page=0;page<5;page++){
  const result=await describe(token);
  if(!Array.isArray(result.Sessions)||result.Sessions.length>50)throw Error('Incomplete stream snapshot');
  for(const row of result.Sessions){
   if(!row||typeof row!=='object')throw Error('Invalid provider session');
   const s=row as Record<string,unknown>;
   if(typeof s.Id!=='string'||!s.Id||s.Id.length>256||seen.has(s.Id)||s.UserId!==claim.provider_user||s.StackName!==claim.stack_name||s.FleetName!==claim.fleet_name||s.AuthenticationType!=='API'||!['ACTIVE','PENDING','EXPIRED'].includes(String(s.State)))throw Error('Unverified provider session');
   seen.add(s.Id);if(s.State!=='EXPIRED')active.push(s.Id);
  }
  if(!result.NextToken)return active;
  if(typeof result.NextToken!=='string'||tokens.has(result.NextToken)||result.NextToken.length>8192)throw Error('Invalid pagination');
  tokens.add(result.NextToken);token=result.NextToken;
 }
 throw Error('Provider snapshot exceeded page bound');
}
/** Validate all pages before issuing any destructive operation. Empty means observed absence only. */
export async function reconcileOwnedStreams(claim:CleanupClaim,describe:(token?:string)=>Promise<DescribePage>,expire:(id:string)=>Promise<void>):Promise<'empty'|'pending'>{
 const streams=await listOwnedStreams(claim,describe);
 for(const id of streams)await expire(id);
 return streams.length?'pending':'empty';
}
