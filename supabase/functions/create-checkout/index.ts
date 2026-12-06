import {invoicePaymentMinorUnits} from '../_shared/invoice-payment.ts';
import {approvedPaymentDeployment,stripeKeyMatchesMode,paymentUuid,approvedStripePrice} from '../_shared/payment-environment.ts';
import {authenticateRequest} from '../_shared/auth.ts';
import {openReservedStripeCheckout} from '../_shared/invoice-attempt-gateway.ts';
import Stripe from 'https://esm.sh/stripe@18.5.0';
import {createClient} from 'npm:@supabase/supabase-js@2.57.2';
import {corsHeaders,rateLimit,rateLimitResponse,getClientIp} from '../_shared/cors.ts';

Deno.serve(async(req)=>{
 if(req.method==='OPTIONS')return new Response(null,{headers:corsHeaders});
 const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...corsHeaders,'Content-Type':'application/json','Cache-Control':'no-store'}});
 if(req.method!=='POST')return json({error:'Use POST'},405);
 if(!rateLimit(getClientIp(req),20,60000))return rateLimitResponse();
 try{
  const env=(key:string)=>Deno.env.get(key);
  const deployment=approvedPaymentDeployment(env,env('STRIPE_WEBHOOK_MODE'));
  const secret=env('STRIPE_SECRET_KEY');
  if(!deployment||!secret||!stripeKeyMatchesMode(secret,deployment.mode)||env('UNIPATHWAY_STRIPE_CHECKOUT_ENABLED')!=='true')return json({error:'Card checkout is not activated for this verified payment environment. Contact finance.'},503);
  // The browser Origin is not a trusted payment return address. Both native
  // and web clients return through the fixed approved HTTPS site.
  const auth=await authenticateRequest(req);if(auth instanceof Response)return auth;
  const caller=createClient(env('SUPABASE_URL')||'',env('SUPABASE_ANON_KEY')||'',{global:{headers:{Authorization:req.headers.get('Authorization')!}},auth:{persistSession:false,autoRefreshToken:false}});
  const {data:verified,error:identityError}=await caller.auth.getUser();
  if(identityError||!verified?.user||verified.user.id!==auth.userId||!verified.user.email||!paymentUuid(auth.userId))return json({error:'Verified account required'},401);
  const raw=await req.text();if(raw.length>4096)return json({error:'Invalid checkout request'},400);
  let body:Record<string,unknown>;
  try{body=JSON.parse(raw);if(!body||typeof body!=='object'||Array.isArray(body))throw Error();}catch{return json({error:'Invalid checkout request'},400);}
  const {price_id,invoiceId,amount}=body;
  if((price_id!==undefined)===(invoiceId!==undefined))return json({error:'Choose one invoice or an approved subscription plan'},400);
  if(body.provider!==undefined&&body.provider!=='stripe')return json({error:'This provider is not activated for invoice checkout'},409);
  const [profile,roles]=await Promise.all([
   caller.from('profiles').select('tenant_id').eq('user_id',auth.userId).single(),
   caller.from('user_roles').select('role,tenant_id').eq('user_id',auth.userId),
  ]);
  if(profile.error||roles.error||!Array.isArray(roles.data))return json({error:'Verified role membership required'},403);
  const tenant=profile.data?.tenant_id;
  const memberships=roles.data;
  const hasRole=(role:string)=>memberships.some(r=>r.role===role&&(role==='superadmin'?r.tenant_id===null:paymentUuid(tenant)&&r.tenant_id===tenant));
  const stripe=new Stripe(secret,{apiVersion:'2025-08-27.basil'});
  if(price_id!==undefined){
   if(env('UNIPATHWAY_STRIPE_SUBSCRIPTIONS_ENABLED')!=='true'||!approvedStripePrice(price_id,env('UNIPATHWAY_STRIPE_APPROVED_PRICE_IDS'))||!(hasRole('superadmin')||hasRole('centre_director')))return json({error:'Subscription checkout is not authorised for this plan and account'},403);
   // Subscription account binding and entitlement reconciliation need their
   // own verified workflow. Do not look up another customer's Stripe ID by email.
   const session=await stripe.checkout.sessions.create({customer_email:verified.user.email,line_items:[{price:price_id as string,quantity:1}],mode:'subscription',success_url:deployment.origin+'/director?checkout=success',cancel_url:deployment.origin+'/?checkout=cancelled'});
   if(!session.url)return json({error:'Checkout unavailable'},503);
   return json({provider:'stripe',url:session.url,mode:deployment.mode});
  }
  if(!paymentUuid(invoiceId)||!hasRole('student')||!paymentUuid(tenant))return json({error:'An assigned student invoice is required'},403);
  const {data:invoice,error}=await caller.from('invoices').select('id,tenant_id,amount,paid,sponsor_amount,type,student_id,status').eq('id',invoiceId).eq('tenant_id',tenant).eq('student_id',auth.userId).maybeSingle();
  if(error||!invoice)return json({error:'Invoice not found or not accessible'},404);
  let minor:number;
  try{
   minor=invoicePaymentMinorUnits(invoice,auth.userId);
   if(amount!==undefined&&invoicePaymentMinorUnits(invoice,auth.userId,amount)!==minor)throw Error('Partial card payments require a separately verified payment arrangement. Contact finance.');
  }catch(e){return json({error:e instanceof Error?e.message:'Invoice payment unavailable'},400);}
  if(env('UNIPATHWAY_PAYMENT_RESERVATION_APPROVED')!=='true'||env('UNIPATHWAY_STRIPE_LEGACY_CALLBACKS_ENABLED')==='true')return json({error:'Reserved invoice checkout is awaiting reconciliation approval. Contact finance.'},503);
  // A checkout must not accept money before the receipt ledger exists. The
  // service client is used only to check this private schema, never to read
  // or choose a learner invoice or expose receipt contents.
  const serviceKey=env('SUPABASE_SERVICE_ROLE_KEY');
  if(!serviceKey||!env('STRIPE_WEBHOOK_SECRET'))return json({error:'Payment reconciliation is not configured'},503);
  const service=createClient(env('SUPABASE_URL')||'',serviceKey,{auth:{persistSession:false,autoRefreshToken:false}});
  const readiness=await service.from('unipathway_stripe_receipts').select('event_id').limit(0);
  if(readiness.error)return json({error:'Payment receipt ledger is not available. Contact finance.'},503);
  const payerEmail=verified.user.email;
  const expected={invoiceId:invoice.id,tenantId:tenant,studentId:auth.userId,amountMinor:minor,mode:deployment.mode};
  const result=await openReservedStripeCheckout(
   async(name,args)=>await service.rpc(name,args),expected,{
    create:async(attempt,idempotencyKey)=>{
     const metadata={invoice_id:invoice.id,tenant_id:tenant,paid_by:auth.userId,payment_attempt_id:attempt.id};
     return stripe.checkout.sessions.create({
      customer_email:payerEmail,mode:'payment',payment_method_types:['card'],
      client_reference_id:attempt.id,
      line_items:[{price_data:{currency:'pkr',unit_amount:minor,product_data:{name:'UniPathway '+(invoice.type||'tuition')+' invoice'}},quantity:1}],
      payment_intent_data:{metadata},metadata,
      success_url:deployment.origin+'/student/finance?payment=success',cancel_url:deployment.origin+'/student/finance?payment=cancelled',
     },{idempotencyKey});
    },
    retrieve:reference=>stripe.checkout.sessions.retrieve(reference),
   });
  return json(result);
 }catch{
  // No raw provider errors, request metadata, secrets or PII in responses.
  console.error('UniPathway checkout unavailable');
  return json({error:'Checkout could not be confirmed. Check the invoice or contact finance before retrying.'},503);
 }
});
