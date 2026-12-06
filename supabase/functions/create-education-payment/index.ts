import {corsHeaders,rateLimit,rateLimitResponse,getClientIp} from '../_shared/cors.ts';
import {authenticateRequest} from '../_shared/auth.ts';
import {paymentUuid} from '../_shared/payment-environment.ts';
import {createClient} from 'https://esm.sh/@supabase/supabase-js@2';
const manualRails=['bank_transfer','bank_counter','cash_deposit','employer_invoice','government_claim','raast','mobile_wallet'];
const providers:Record<string,readonly string[]>={stripe:['card','payment_gateway'],adyen:['card','payment_gateway'],raast:['raast','bank_transfer'],bank_transfer:['bank_transfer','bank_counter'],jazzcash:['mobile_wallet','payment_gateway'],easypaisa:['mobile_wallet','payment_gateway'],nayapay:['mobile_wallet','bank_transfer'],sadapay:['mobile_wallet','bank_transfer'],bank_alfalah:['bank_transfer','card','payment_gateway']};

Deno.serve(async(req)=>{
 const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...corsHeaders,'Content-Type':'application/json','Cache-Control':'no-store'}});
 if(req.method==='OPTIONS')return new Response(null,{headers:corsHeaders});
 if(req.method!=='POST')return json({error:'Use POST'},405);
 if(!rateLimit(getClientIp(req),20,60000))return rateLimitResponse();
 try{
  const auth=await authenticateRequest(req);if(auth instanceof Response)return auth;
  const raw=await req.text();if(raw.length>4096)return json({error:'Invalid payment request'},400);
  let body;try{body=JSON.parse(raw);}catch{return json({error:'Invalid payment request'},400);}
  const {orderId,allocationId,rail,provider}=body||{};
  if(!paymentUuid(orderId)||!paymentUuid(allocationId)||typeof rail!=='string'||!['card','payment_gateway',...manualRails].includes(rail)||provider!==undefined&&(typeof provider!=='string'||!Object.hasOwn(providers,provider)||!providers[provider].includes(rail)))return json({error:'Choose a valid payment allocation and channel'},400);
  if(['card','payment_gateway','mobile_wallet','raast'].includes(rail)&&typeof provider!=='string')return json({error:'Choose a supported provider'},400);
  const sb=createClient(Deno.env.get('SUPABASE_URL')!,Deno.env.get('SUPABASE_ANON_KEY')!,{global:{headers:{Authorization:req.headers.get('Authorization')!}},auth:{persistSession:false,autoRefreshToken:false}});
  const [order,allocation]=await Promise.all([
   sb.from('education_orders').select('id,tenant_id,status').eq('id',orderId).maybeSingle(),
   sb.from('education_payment_allocations').select('id,order_id,tenant_id,payer_user_id,amount_pkr,status').eq('id',allocationId).eq('order_id',orderId).maybeSingle()
  ]);
  if(order.error||allocation.error||!order.data||!allocation.data)return json({error:'Payment allocation unavailable'},404);
  const o=order.data,a=allocation.data;
  if(!paymentUuid(o.tenant_id)||a.tenant_id!==o.tenant_id||a.payer_user_id!==auth.userId)return json({error:'This payment allocation is not assigned to you'},403);
  if(!['due','failed'].includes(a.status)||['paid','cancelled','refunded'].includes(o.status))return json({error:'This allocation requires finance review before a new payment'},409);
  const amount=Number(a.amount_pkr),minor=Math.round(amount*100);
  if(!Number.isFinite(amount)||!Number.isSafeInteger(minor)||minor<=0||Math.abs(amount*100-minor)>1e-7)return json({error:'Payment allocation requires finance review'},409);
  // Do not read administrator-only provider configuration or metadata using
  // an arbitrary provider key. Until a reviewed checkout/settlement adapter
  // is activated, no external payment is initiated from this endpoint.
  if(['card','payment_gateway','mobile_wallet','raast'].includes(rail))return json({error:'This institutional payment channel is not connected for online checkout. Contact finance for a verified arrangement.'},409);
  return json({mode:'contact_finance',rail,provider:provider||null,orderId,allocationId,amountMinor:minor,currency:'PKR',settled:false,message:'Ask finance for verified payment instructions for this allocation. No payment has been initiated or received.'});
 }catch{return json({error:'Payment request could not be verified. Contact finance.'},503);}
});
