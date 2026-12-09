/** Signed, text-only Meta ingress. This is not an automated responder. */
export const MAX_WHATSAPP_BYTES=256000;
const MAX_EVENTS=100;
const record=(x:unknown):x is Record<string,unknown>=>!!x&&typeof x==='object'&&!Array.isArray(x);
export type InboundEvent={provider_id:string;sender:string;sent_at:string;kind:'text'|'opt_out';body:string};
export async function readWebhookBytes(req:Request):Promise<Uint8Array<ArrayBuffer>>{
 const length=req.headers.get('content-length');
 if(length!==null&&(!/^\d+$/.test(length)||Number(length)>MAX_WHATSAPP_BYTES))throw Error('body');
 const reader=req.body?.getReader();if(!reader)throw Error('body');
 const result=new Uint8Array(MAX_WHATSAPP_BYTES);let offset=0;
 try{for(;;){const {done,value}=await reader.read();if(done)break;if(offset+value.length>result.length){await reader.cancel();throw Error('body');}result.set(value,offset);offset+=value.length;}}finally{reader.releaseLock();}
 return result.slice(0,offset);
}
export async function verifyWebhookSignature(bytes:Uint8Array<ArrayBuffer>,signature:string|null,secret:string):Promise<boolean>{
 if(!signature||!/^sha256=[0-9a-f]{64}$/i.test(signature)||secret.length<16)return false;
 try{
  const expected=Uint8Array.from(signature.slice(7).match(/../g)!,pair=>parseInt(pair,16));
  const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(secret),{name:'HMAC',hash:'SHA-256'},false,['verify']);
  return await crypto.subtle.verify('HMAC',key,expected,bytes);
 }catch{return false;}
}
export function parseInboundEvents(payload:unknown,phoneId:string,now:number):InboundEvent[]{
 if(!/^\d{6,24}$/.test(phoneId)||!Number.isFinite(now))throw Error('config');
 if(!record(payload)||payload.object!=='whatsapp_business_account'||!Array.isArray(payload.entry))return [];
 const events:InboundEvent[]=[];
 let count=0;
 for(const entry of payload.entry){
  if(!record(entry)||!Array.isArray(entry.changes))continue;
  for(const change of entry.changes){
   if(!record(change)||change.field!=='messages'||!record(change.value))continue;
   const value=change.value;
   if(!record(value.metadata)||value.metadata.phone_number_id!==phoneId||!Array.isArray(value.messages))continue;
   for(const m of value.messages){
    if(++count>MAX_EVENTS)throw Error('batch');
    if(!record(m)||m.type!=='text'||!record(m.text)||typeof m.text.body!=='string'||typeof m.id!=='string'||!/^wamid\.[A-Za-z0-9_=+/-]{1,220}$/.test(m.id)||typeof m.from!=='string'||!/^\d{7,18}$/.test(m.from)||typeof m.timestamp!=='string'||!/^\d{10}$/.test(m.timestamp))continue;
    const stamp=Number(m.timestamp)*1000;
    if(stamp<now-7*86400000||stamp>now+5*60000)continue;
    const body=m.text.body.trim();
    if(!body||body.length>2000)continue;
    const optOut=/^(stop|unsubscribe|opt[ -]?out|بند)$/iu.test(body.normalize('NFKC'));
    events.push({provider_id:m.id,sender:m.from,sent_at:new Date(stamp).toISOString(),kind:optOut?'opt_out':'text',body:optOut?'Contact opt-out requested.':body});
   }
  }
 }
 return events;
}
