// Server-only outbox transport. No scheduled worker or provider call is installed here.
export const PARTNER="unipathway";
export const ENDPOINT='https://uvseiopnzaihcdzzeduh.supabase.co/functions/v1/academy-teams-sync';
export function validTeamsJoinUrl(value){
 if(typeof value!=='string'||value.length>4096||!/^https:\/\/(?:teams\.microsoft\.com|teams\.cloud\.microsoft)\//i.test(value)||/[\s\\\u0000-\u001f\u007f]/.test(value))return null;
 try{
  const u=new URL(value);
  if(u.protocol!=='https:'||!['teams.microsoft.com','teams.cloud.microsoft'].includes(u.hostname)||u.username||u.password||u.port||u.hash)return null;
  if(!/^\/l\/meetup-join\/[^/]+\/\d+\/?$/.test(u.pathname)&&!/^\/meet\/\d{8,20}\/?$/.test(u.pathname))return null;
  if(/%2f|%5c|%00|%0a|%0d/i.test(u.pathname))return null;
  return u.href;
 }catch{return null}
}

const plain=x=>!!x&&typeof x==='object'&&!Array.isArray(x);
const exact=(x,k)=>plain(x)&&Object.keys(x).length===k.length&&k.every(v=>Object.hasOwn(x,v));
const uuid=s=>typeof s==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(s);
const ref=(s,n)=>typeof s==='string'&&s.length>=1&&s.length<=n&&s===s.trim()&&!/[\u0000-\u001f\u007f]/.test(s);
const hex=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
export const SYNC_VERSION='zakstrader-teams-sync-v1';
export const partners=['unipathway','skillfinch'];
function instant(s){
 if(typeof s!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(s))return null;
 const n=Date.parse(s);return Number.isFinite(n)&&new Date(n).toISOString()===s?n:null;
}
export function normalizeSync(input,now){
 if(!exact(input,['version','roomId','cohortRef','sessionRef','revision','observedAt','status','startsAt','endsAt','joinUrl'])||input.version!==SYNC_VERSION||!uuid(input.roomId)||!ref(input.cohortRef,100)||!ref(input.sessionRef,200)||!Number.isInteger(input.revision)||input.revision<1||input.revision>2147483647||!Number.isFinite(now))return null;
 const observed=instant(input.observedAt);if(observed===null||observed>now+30000||observed<now-300000)return null;
 const base={version:SYNC_VERSION,roomId:input.roomId.toLowerCase(),cohortRef:input.cohortRef,sessionRef:input.sessionRef,revision:input.revision,observedAt:input.observedAt,status:input.status};
 if(input.status==='cancelled')return input.startsAt===null&&input.endsAt===null&&input.joinUrl===null?{...base,startsAt:null,endsAt:null,joinUrl:null}:null;
 const start=instant(input.startsAt),end=instant(input.endsAt),join=validTeamsJoinUrl(input.joinUrl);
 if(input.status!=='scheduled'||start===null||end===null||end<=start||end-start>28800000||!join||end<now-900000)return null;
 return {...base,startsAt:input.startsAt,endsAt:input.endsAt,joinUrl:join};
}

async function boundedReceipt(response){
 if(!response.body||!/^application\/json(?:;|$)/i.test(response.headers.get('Content-Type')||''))return null;
 const reader=response.body.getReader();const decoder=new TextDecoder('utf-8',{fatal:true});let size=0,raw='';
 try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>2048){await reader.cancel();return null;}raw+=decoder.decode(value,{stream:true});}return JSON.parse(raw+decoder.decode());}catch{return null;}finally{reader.releaseLock();}
}
export async function sendAcademyTeamsSync(input,get,request=fetch,now=Date.now()){
 if(typeof window!=='undefined'||get('UNIPATHWAY_ZAKSTRADER_TEAMS_SYNC_ENABLED')!=='true')return {status:'disabled',revision:null};
 const key=get('ZAKSTRADER_TEAMS_SYNC_UNIPATHWAY_KEY');
 if(!hex(key)||key===get('ZAKSTRADER_PROGRAMMES_UNIPATHWAY_KEY')||key===get('ZAKSTRADER_EDUCATION_SHARED_SECRET'))return {status:'disabled',revision:null};
 const body=normalizeSync(input,now);if(!body)return {status:'reconcile-required',revision:null};
 try{
  const response=await request(ENDPOINT,{method:'POST',headers:{'X-Academy-Partner':PARTNER,'X-Academy-Teams-Key':key,'Content-Type':'application/json',Accept:'application/json'},body:JSON.stringify(body),redirect:'error',signal:AbortSignal.timeout(8000)});
  if([400,401,403,405,413].includes(response.status))return {status:'reconcile-required',revision:null};
  if(response.status!==200&&response.status!==409)return {status:'retry-same',revision:null};
  const receipt=await boundedReceipt(response);
  if(!exact(receipt,['status','revision'])||!Number.isInteger(receipt.revision)||receipt.revision<0||receipt.revision>2147483647)return {status:'retry-same',revision:null};
  if(response.status===200&&['accepted','duplicate'].includes(receipt.status)&&receipt.revision===body.revision)return {status:receipt.status,revision:receipt.revision};
  if(response.status===409&&['stale','gap','conflict','stale_observation'].includes(receipt.status))return {status:'reconcile-required',revision:receipt.revision};
  return {status:'retry-same',revision:null};
 }catch{return {status:'retry-same',revision:null}}
}
