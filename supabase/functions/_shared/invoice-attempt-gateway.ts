import {paymentUuid,type PaymentMode} from './payment-environment.ts';

export type InvoiceAttemptRequest={invoiceId:string;tenantId:string;studentId:string;amountMinor:number;mode:PaymentMode};
export type InvoiceAttempt={id:string;status:'reserved'|'checkout_created';provider:'stripe'|'adyen';mode:PaymentMode;reference:string|null;expiresAt:string|null};
export type AttemptRpc=(name:string,args:Record<string,unknown>)=>PromiseLike<{data:unknown;error:unknown}>;
const record=(value:unknown):Record<string,unknown>|null=>value&&typeof value==='object'&&!Array.isArray(value)?value as Record<string,unknown>:null;
const providerRef=(provider:InvoiceAttempt['provider'],mode:PaymentMode,value:unknown):value is string=>typeof value==='string'&&value.length<=128&&(provider==='stripe'?new RegExp('^cs_'+mode+'_[A-Za-z0-9]+$').test(value):/^PL[A-Za-z0-9]+$/.test(value));
const stamp=(value:unknown)=>typeof value==='string'?Date.parse(value):NaN;
export function verifiedAttempt(value:unknown,expected:InvoiceAttemptRequest,provider:InvoiceAttempt['provider']):InvoiceAttempt{
 const row=record(value);
 if(!row||!paymentUuid(row.id)||row.invoice_id!==expected.invoiceId||row.tenant_id!==expected.tenantId||row.student_id!==expected.studentId
 ||row.provider!==provider||row.mode!==expected.mode||row.currency!=='PKR'||row.amount_minor!==expected.amountMinor
 ||!Number.isFinite(stamp(row.created_at))||!['reserved','checkout_created'].includes(String(row.status)))throw Error('Unverified invoice reservation');
 if(row.status==='reserved'){
  if(row.provider_reference!==null||row.provider_expires_at!==null)throw Error('Unexpected provider receipt');
  return {id:row.id,status:'reserved',provider,mode:expected.mode,reference:null,expiresAt:null};
 }
 if(!providerRef(provider,expected.mode,row.provider_reference)||typeof row.provider_expires_at!=='string'||!Number.isFinite(stamp(row.provider_expires_at)))throw Error('Invalid bound provider receipt');
 return {id:row.id,status:'checkout_created',provider,mode:expected.mode,reference:row.provider_reference,expiresAt:row.provider_expires_at};
}
export async function reserveInvoiceAttempt(rpc:AttemptRpc,expected:InvoiceAttemptRequest,provider:InvoiceAttempt['provider']){
 const r=await rpc('reserve_unipathway_invoice_payment',{p_invoice:expected.invoiceId,p_tenant:expected.tenantId,p_student:expected.studentId,p_provider:provider,p_mode:expected.mode,p_amount_minor:expected.amountMinor});
 if(r.error)throw Error('Payment attempt requires finance review');
 return verifiedAttempt(r.data,expected,provider);
}
export async function bindInvoiceAttempt(rpc:AttemptRpc,attempt:InvoiceAttempt,expected:InvoiceAttemptRequest,providerReference:string,expiresAt:string){
 const r=await rpc('bind_unipathway_invoice_checkout',{p_attempt:attempt.id,p_provider:attempt.provider,p_mode:attempt.mode,p_reference:providerReference,p_expires_at:expiresAt});
 if(r.error)throw Error('Provider checkout receipt could not be recorded');
 const bound=verifiedAttempt(r.data,expected,attempt.provider);
 if(bound.id!==attempt.id||bound.status!=='checkout_created'||bound.reference!==providerReference||stamp(bound.expiresAt)!==stamp(expiresAt))throw Error('Provider checkout binding could not be verified');
 return bound;
}
export function verifiedStripeSession(value:unknown,attempt:InvoiceAttempt,expected:InvoiceAttemptRequest,now=Date.now()){
 const row=record(value),metadata=record(row?.metadata);
 if(!row||attempt.provider!=='stripe'||!providerRef('stripe',expected.mode,row.id)||attempt.reference!==null&&attempt.reference!==row.id||row.livemode!==(expected.mode==='live')
 ||row.mode!=='payment'||row.status!=='open'||row.payment_status!=='unpaid'||row.currency!=='pkr'||row.amount_total!==expected.amountMinor
 ||row.client_reference_id!==attempt.id||metadata?.payment_attempt_id!==attempt.id||metadata?.invoice_id!==expected.invoiceId||metadata?.tenant_id!==expected.tenantId||metadata?.paid_by!==expected.studentId
 ||typeof row.expires_at!=='number'||!Number.isSafeInteger(row.expires_at)||row.expires_at*1000<=now||row.expires_at*1000>now+72*3600000||typeof row.url!=='string'||row.url.length>4096)throw Error('Existing checkout requires provider review');
 const url=new URL(row.url);
 if(url.origin!=='https://checkout.stripe.com'||url.username||url.password||url.pathname==='/')throw Error('Unverified Stripe checkout destination');
 const expiry=new Date(row.expires_at*1000).toISOString();
 if(attempt.expiresAt&&stamp(attempt.expiresAt)!==stamp(expiry))throw Error('Checkout expiry changed; review required');
 return {reference:row.id,url:url.href,expiresAt:expiry};
}
/** The caller has already authenticated and verified invoice ownership. No
 * provider call before a durable reservation; no redirect before binding.
 * Unknown outcomes stay reserved. Only the same provider may retry. */
export async function openReservedStripeCheckout(
 rpc:AttemptRpc,expected:InvoiceAttemptRequest,
 transport:{create:(attempt:InvoiceAttempt,idempotencyKey:string)=>Promise<unknown>;retrieve:(reference:string)=>Promise<unknown>},
 now=Date.now(),
){
 const attempt=await reserveInvoiceAttempt(rpc,expected,'stripe');
 const session=attempt.status==='checkout_created'?await transport.retrieve(attempt.reference!):await transport.create(attempt,'uni-invoice-attempt-v1:'+attempt.id);
 const verified=verifiedStripeSession(session,attempt,expected,now);
 await bindInvoiceAttempt(rpc,attempt,expected,verified.reference,verified.expiresAt);
 return {provider:'stripe' as const,mode:expected.mode,url:verified.url,attemptId:attempt.id};
}
