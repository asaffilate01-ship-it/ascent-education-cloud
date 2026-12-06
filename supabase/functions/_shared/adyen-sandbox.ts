import {approvedPaymentDeployment,paymentUuid} from './payment-environment.ts';

type Env=(key:string)=>string|undefined;
type ReservedAttempt={id:string;amountMinor:number;currency:'PKR';provider:'adyen';mode:'test'};

/** Test transport only. A future endpoint must first reserve a payment attempt
 * in the isolated demo database and persist the returned link receipt before
 * exposing it to a learner. Not callable from the production checkout route.
 */
export async function createAdyenSandboxLink(get:Env,attempt:ReservedAttempt,transport:typeof fetch=fetch){
 const deployment=approvedPaymentDeployment(get,'test');
 const apiKey=get('ADYEN_TEST_API_KEY'),merchantAccount=get('ADYEN_TEST_MERCHANT_ACCOUNT');
 if(!deployment||get('UNIPATHWAY_ADYEN_SANDBOX_ENABLED')!=='true'||!apiKey||!merchantAccount||!/^[A-Za-z0-9_-]{1,100}$/.test(merchantAccount))throw Error('Adyen sandbox is not verified');
 if(!paymentUuid(attempt.id)||attempt.mode!=='test'||attempt.provider!=='adyen'||attempt.currency!=='PKR'||!Number.isSafeInteger(attempt.amountMinor)||attempt.amountMinor<=0)throw Error('Invalid reserved payment attempt');
 const reference='uni-test-'+attempt.id;
 const response=await transport('https://checkout-test.adyen.com/v72/paymentLinks',{
  method:'POST',redirect:'error',signal:AbortSignal.timeout(15000),
  headers:{'X-API-Key':apiKey,'Content-Type':'application/json','Idempotency-Key':attempt.id},
  body:JSON.stringify({merchantAccount,reference,amount:{currency:'PKR',value:attempt.amountMinor},countryCode:'PK',description:'UniPathway sandbox invoice',reusable:false,returnUrl:deployment.origin+'/student/finance?payment=success'}),
 });
 if(!response.ok)throw Error('Adyen sandbox link could not be confirmed');
 const data=await response.json();
 if(!data||typeof data.id!=='string'||!/^PL[A-Za-z0-9]+$/.test(data.id)||typeof data.url!=='string'||typeof data.expiresAt!=='string')throw Error('Invalid Adyen link receipt');
 let url:URL;try{url=new URL(data.url);}catch{throw Error('Invalid Adyen checkout destination');}
 if(url.origin!=='https://test.adyen.link'||url.username||url.password||url.hash||url.pathname==='/')throw Error('Invalid Adyen checkout destination');
 const expires=Date.parse(data.expiresAt);
 if(!Number.isFinite(expires)||expires<=Date.now())throw Error('Expired Adyen link receipt');
 return {attemptId:attempt.id,provider:'adyen' as const,mode:'test' as const,reference,linkId:data.id,url:url.href,expiresAt:data.expiresAt,amountMinor:attempt.amountMinor,currency:'PKR' as const,status:'checkout_created' as const};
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
