import {createClient} from 'https://esm.sh/@supabase/supabase-js@2';
import {readWebhookBytes,verifyWebhookSignature,parseInboundEvents} from '../_shared/unipathway-whatsapp-ingress.ts';

const plain=(body:string,status=200)=>new Response(body,{status,headers:{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
Deno.serve(async req=>{
 if(Deno.env.get('UNIPATHWAY_WA_PRIVATE_INGRESS_ENABLED')!=='true')return plain('Not enabled',503);
 const phone=Deno.env.get('UNIPATHWAY_WA_PHONE_NUMBER_ID')||'';
 const tenant=Deno.env.get('UNIPATHWAY_WA_TENANT_ID')||'';
 const token=Deno.env.get('UNIPATHWAY_WA_VERIFY_TOKEN')||'';
 const secret=Deno.env.get('UNIPATHWAY_WA_APP_SECRET')||'';
 if(!/^\d{6,24}$/.test(phone)||!/^\w{8}-\w{4}-\w{4}-\w{4}-\w{12}$/.test(tenant)||token.length<16||secret.length<16)return plain('Not configured',503);
 if(req.method==='GET'){
  const url=new URL(req.url),challenge=url.searchParams.get('hub.challenge')||'';
  return url.searchParams.get('hub.mode')==='subscribe'&&url.searchParams.get('hub.verify_token')===token&&/^\d{1,40}$/.test(challenge)?plain(challenge):plain('Forbidden',403);
 }
 if(req.method!=='POST')return plain('Method not allowed',405);
 try{
  let bytes:Uint8Array<ArrayBuffer>;
  try{bytes=await readWebhookBytes(req);}catch{return plain('Invalid or oversized body',413);}
  if(!await verifyWebhookSignature(bytes,req.headers.get('x-hub-signature-256'),secret))return plain('Unauthorized',401);
  let events;
  try{events=parseInboundEvents(JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes)),phone,Date.now());}catch{return plain('Invalid payload',400);}
  if(!events.length)return plain('OK');
  const url=Deno.env.get('SUPABASE_URL'),key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if(!url||!key)return plain('Unavailable',503);
  const client=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
  // One atomic, idempotent database operation for the signed batch. Never log
  // payloads or call Meta, an LLM, or any outbound service from this endpoint.
  const result=await client.rpc('ingest_uni_whatsapp_events',{p_tenant:tenant,p_phone:phone,p_events:events});
  if(result.error||typeof result.data!=='number'||!Number.isSafeInteger(result.data)||result.data<0||result.data>events.length)return plain('Unavailable',503);
  return plain('OK');
 }catch{return plain('Unavailable',503);}
});
