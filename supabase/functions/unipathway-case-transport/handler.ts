const project='https://sthrhcmjypwuorlbscfw.supabase.co';
const uuid=/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const hex=/^[0-9a-f]{64}$/i;
const encoder=new TextEncoder();
export async function transport(req:Request,env:(key:string)=>string|undefined,send:typeof fetch=fetch){
 const reply=(status:number,data:unknown=null)=>Response.json(data,{status,headers:{'cache-control':'no-store'}});
 const secret=env('UNIPATHWAY_CASE_SEND_SECRET'),key=env('SUPABASE_SERVICE_ROLE_KEY');
 if(!secret||!hex.test(secret)||!key||env('SUPABASE_URL')?.replace(/\/$/,'')!==project||secret===env('UNIPATHWAY_ARCHIVE_SECRET'))return reply(503);
 if(req.method!=='POST'||req.headers.get('content-type')!=='application/json')return reply(405);
 const time=req.headers.get('x-case-time')||'',mac=req.headers.get('x-case-mac')||'';
 if(!hex.test(mac)||!/^\d{13}$/.test(time)||Math.abs(Number(time)-Date.now())>60000)return reply(401);
 try{
  const reader=req.body?.getReader();
  if(!reader)return reply(400);
  let text='';
  const decoder=new TextDecoder('utf-8',{fatal:true});
  while(true){
   const {value,done}=await reader.read();
   if(done)break;
   if(text.length+value.length>1024){await reader.cancel();return reply(413)}
   text+=decoder.decode(value,{stream:true});
  }
  text+=decoder.decode();
  const k=await crypto.subtle.importKey('raw',encoder.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['verify']);
  const bytes=Uint8Array.from(mac.match(/../g)!,x=>parseInt(x,16));
  if(!await crypto.subtle.verify('HMAC',k,bytes,encoder.encode('case-send-v1.'+time+'.'+text)))return reply(401);
  const {sender,action,id,nonce,documents}=JSON.parse(text);
  if(typeof sender!=='string'||!['admin@unipathway.pk','jobs@unipathway.pk'].includes(sender)||!['claim','accepted','unknown'].includes(action)||
   typeof nonce!=='string'||!uuid.test(nonce)||(action==='claim'?id!==null:typeof id!=='string'||!uuid.test(id)))return reply(400);
  const r=await send(project+'/rest/v1/rpc/uni_case_transport',{method:'POST',redirect:'error',signal:AbortSignal.timeout(15000),
   headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json'},
   body:JSON.stringify({p_sender:sender,p_action:action==='claim'&&documents===true?'claim_documents':action,p_id:id,p_nonce:nonce})});
  if(!r.ok)return reply(502);
  return reply(200,await r.json());
 }catch{return reply(502)}
}
