import {approvedPaymentDeployment,paymentUuid} from './payment-environment.ts';
import {reserveInvoiceAttempt,bindInvoiceAttempt,type AttemptRpc,type InvoiceAttemptRequest,type InvoiceAttempt} from './invoice-attempt-gateway.ts';

type Env=(key:string)=>string|undefined;
type ReservedAttempt={id:string;amountMinor:number;currency:'PKR';provider:'adyen';mode:'test'};
const validLinkId=(value:unknown):value is string=>typeof value==='string'&&/^PL[A-Za-z0-9]{1,126}$/.test(value);
function sandboxConfig(get:Env){
 const deployment=approvedPaymentDeployment(get,'test');
 const apiKey=get('ADYEN_TEST_API_KEY'),merchantAccount=get('ADYEN_TEST_MERCHANT_ACCOUNT');
 if(!deployment||get('UNIPATHWAY_ADYEN_SANDBOX_ENABLED')!=='true'||!apiKey||!merchantAccount||!/^[A-Za-z0-9_-]{1,100}$/.test(merchantAccount))throw Error('Adyen sandbox is not verified');
 return {deployment,apiKey,merchantAccount};
}
function checkoutDestination(value:unknown,id:string){
 if(typeof value!=='string'||value.length>4096)throw Error('Invalid Adyen checkout destination');
 let url:URL;try{url=new URL(value);}catch{throw Error('Invalid Adyen checkout destination');}
 if(url.origin!=='https://test.adyen.link'||url.username||url.password||url.hash||url.search||url.pathname!=='/'+id)throw Error('Invalid Adyen checkout destination');
 return url.href;
}


/** Test transport only. A future endpoint must first reserve a payment attempt
 * in the isolated demo database and persist the returned link receipt before
 * exposing it to a learner. Not callable from the production checkout route.
 */
export async function createAdyenSandboxLink(get:Env,attempt:ReservedAttempt,transport:typeof fetch=fetch){
 const {deployment,apiKey,merchantAccount}=sandboxConfig(get);
 if(!paymentUuid(attempt.id)||attempt.mode!=='test'||attempt.provider!=='adyen'||attempt.currency!=='PKR'||!Number.isSafeInteger(attempt.amountMinor)||attempt.amountMinor<=0)throw Error('Invalid reserved payment attempt');
 const reference='uni-test-'+attempt.id;
 const response=await transport('https://checkout-test.adyen.com/v72/paymentLinks',{
  method:'POST',redirect:'error',signal:AbortSignal.timeout(15000),
  headers:{'X-API-Key':apiKey,'Content-Type':'application/json','Idempotency-Key':attempt.id},
  body:JSON.stringify({merchantAccount,reference,amount:{currency:'PKR',value:attempt.amountMinor},countryCode:'PK',description:'UniPathway sandbox invoice',reusable:false,returnUrl:deployment.origin+'/student/finance?payment=success'}),
 });
 if(!response.ok)throw Error('Adyen sandbox link could not be confirmed');
 const data=await response.json();
 if(!data||!validLinkId(data.id)||typeof data.expiresAt!=='string')throw Error('Invalid Adyen link receipt');
 const url=checkoutDestination(data.url,data.id);
 const expires=Date.parse(data.expiresAt);
 if(!Number.isFinite(expires)||expires<=Date.now())throw Error('Expired Adyen link receipt');
 return {attemptId:attempt.id,provider:'adyen' as const,mode:'test' as const,reference,linkId:data.id,url,expiresAt:data.expiresAt,amountMinor:attempt.amountMinor,currency:'PKR' as const,status:'checkout_created' as const};
}

/** Retrieve server-side link details before returning any URL. Active status
 * only permits checkout; completed/pending/expired is never settlement evidence. */
export async function retrieveAdyenSandboxLink(get:Env,attempt:InvoiceAttempt,expected:InvoiceAttemptRequest,linkId:string,transport:typeof fetch=fetch,now=Date.now()){
 const {apiKey,merchantAccount}=sandboxConfig(get);
 if(expected.mode!=='test'||attempt.mode!=='test'||attempt.provider!=='adyen'||!paymentUuid(attempt.id)||!validLinkId(linkId)||attempt.reference!==null&&attempt.reference!==linkId)throw Error('Invalid Adyen reservation');
 const response=await transport('https://checkout-test.adyen.com/v72/paymentLinks/'+linkId,{
  method:'GET',redirect:'error',signal:AbortSignal.timeout(15000),headers:{'X-API-Key':apiKey},
 });
 if(!response.ok)throw Error('Adyen link details could not be confirmed');
 const row=await response.json();
 if(!row||row.id!==linkId||row.merchantAccount!==merchantAccount||row.reference!=='uni-test-'+attempt.id||row.amount?.value!==expected.amountMinor||row.amount?.currency!=='PKR'||row.status!=='active'||row.reusable===true||typeof row.expiresAt!=='string')throw Error('Adyen checkout requires provider review');
 const expiry=Date.parse(row.expiresAt);
 if(!Number.isFinite(expiry)||expiry<=now||expiry>now+72*3600000||attempt.expiresAt&&Date.parse(attempt.expiresAt)!==expiry)throw Error('Adyen checkout expiry requires provider review');
 return {reference:linkId,url:checkoutDestination(row.url,linkId),expiresAt:row.expiresAt};
}

/** Internal test-only orchestration. Caller must have authenticated and scoped
 * the invoice in an isolated project. Not an HTTP endpoint; do not expose it
 * until signed event ingestion, settlement and all concurrent writers pass. */
export async function openReservedAdyenSandboxCheckout(get:Env,rpc:AttemptRpc,expected:InvoiceAttemptRequest,transport:typeof fetch=fetch){
 sandboxConfig(get);
 if(get('UNIPATHWAY_PAYMENT_RESERVATION_APPROVED')!=='true'||expected.mode!=='test'||!paymentUuid(expected.invoiceId)||!paymentUuid(expected.tenantId)||!paymentUuid(expected.studentId)||!Number.isSafeInteger(expected.amountMinor)||expected.amountMinor<=0)throw Error('Reserved Adyen sandbox checkout is not approved');
 const attempt=await reserveInvoiceAttempt(rpc,expected,'adyen');
 let reference=attempt.reference;
 if(attempt.status==='reserved'){
  const link=await createAdyenSandboxLink(get,{id:attempt.id,provider:'adyen',mode:'test',currency:'PKR',amountMinor:expected.amountMinor},transport);
  reference=link.linkId;
 }
 if(!reference)throw Error('Adyen link requires provider review');
 const verified=await retrieveAdyenSandboxLink(get,attempt,expected,reference,transport);
 await bindInvoiceAttempt(rpc,attempt,expected,verified.reference,verified.expiresAt);
 return {provider:'adyen' as const,mode:'test' as const,url:verified.url,attemptId:attempt.id};
}

type StandardItem={pspReference?:unknown;originalReference?:unknown;merchantAccountCode?:unknown;merchantReference?:unknown;amount?:{value?:unknown;currency?:unknown};eventCode?:unknown;success?:unknown;additionalData?:{hmacSignature?:unknown}};
const escapeField=(value:string)=>value.replaceAll('\\','\\\\').replaceAll(':','\\:');
/** Standard webhook HMAC (not balance-platform webhook protocol). Only the
 * signed fields become evidence. Unsigned additionalData is not trusted. */
export async function adyenSignedEvidence(item:StandardItem,hexKey:string,expectedMerchant:string,expectedReference:string){
 if(!/^[a-f0-9]{64}$/i.test(hexKey)||!item||typeof item!=='object')throw Error('Invalid Adyen verification configuration');
 const {pspReference,originalReference,merchantAccountCode,merchantReference,amount,eventCode,success}=item;
 if(typeof pspReference!=='string'||!pspReference||pspReference.length>100||(originalReference!==undefined&&typeof originalReference!=='string')||merchantAccountCode!==expectedMerchant||merchantReference!==expectedReference||!Number.isSafeInteger(amount?.value)||Number(amount?.value)<=0||amount?.currency!=='PKR'||typeof eventCode!=='string'||!['AUTHORISATION','CAPTURE','CAPTURE_FAILED','REFUND','REFUND_FAILED','CANCELLATION'].includes(eventCode)||!['true','false'].includes(String(success))||typeof success!=='string')throw Error('Unverified Adyen evidence');
 const signature=item.additionalData?.hmacSignature;
 if(typeof signature!=='string'||!/^[A-Za-z0-9+/]{43}=$/.test(signature))throw Error('Missing Adyen signature');
 const payload=[pspReference,originalReference||'',expectedMerchant,expectedReference,String(amount!.value),'PKR',eventCode,success].map(escapeField).join(':');
 const bytes=Uint8Array.from(hexKey.match(/../g)!,v=>parseInt(v,16));
 const key=await crypto.subtle.importKey('raw',bytes,{name:'HMAC',hash:'SHA-256'},false,['verify']);
 const valid=await crypto.subtle.verify('HMAC',key,Uint8Array.from(atob(signature),c=>c.charCodeAt(0)),new TextEncoder().encode(payload));
 if(!valid)throw Error('Invalid Adyen signature');
 // Even successful CAPTURE is evidence for review, not a settled bank receipt.
 // A separate ledger must match the stored attempt, amount, mode and event.
 return {provider:'adyen' as const,reference:expectedReference,pspReference,originalReference:originalReference||null,eventCode,success:success==='true',amountMinor:Number(amount!.value),currency:'PKR' as const,settled:false as const};
}
