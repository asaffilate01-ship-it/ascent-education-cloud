/** Explicit server-only environment boundary. Never infer live/test from a browser. */
export type PaymentMode='test'|'live';
type Env=(key:string)=>string|undefined;
const refPattern=/^[a-z0-9]{20}$/;
const knownLiveRef='sthrhcmjypwuorlbscfw';
export function approvedPaymentDeployment(get:Env,mode:unknown):{mode:PaymentMode;origin:string}|null{
 if(mode!=='test'&&mode!=='live')return null;
 const liveRef=get('UNIPATHWAY_PAYMENT_LIVE_PROJECT_REF')||'';
 const testRef=get('UNIPATHWAY_PAYMENT_TEST_PROJECT_REF')||'';
 if(!refPattern.test(liveRef))return null;
 const ref=mode==='live'?liveRef:testRef;
 if(!refPattern.test(ref)||mode==='test'&&(ref===liveRef||ref===knownLiveRef))return null;
 if(get('UNIPATHWAY_PAYMENT_ENVIRONMENT')!==mode)return null;
 try{
  const db=new URL(get('SUPABASE_URL')||'');
  if(db.origin!=='https://'+ref+'.supabase.co'||db.pathname!=='/'||db.search||db.hash||db.username||db.password)return null;
 }catch{return null;}
 return {mode,origin:mode==='live'?'https://unipathway.pk':'https://demo.unipathway.pk'};
}
export function stripeKeyMatchesMode(key:unknown,mode:PaymentMode){
 return typeof key==='string'&&new RegExp('^(?:sk|rk)_'+mode+'_[A-Za-z0-9]+$').test(key);
}
export const paymentUuid=(value:unknown):value is string=>typeof value==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
export function approvedStripePrice(value:unknown,configured:unknown){
 return typeof value==='string'&&/^price_[A-Za-z0-9]+$/.test(value)&&typeof configured==='string'&&configured.split(',').map(x=>x.trim()).includes(value);
}
/** Full balance checkout only until persistent cross-provider reservations exist.
 * Same invoice/balance/actor shares a Stripe idempotency key. This is not a
 * substitute for provider expiry management or a cross-provider reservation. */
export function stripeInvoiceCheckoutKey(invoiceId:string,userId:string,amountMinor:number){
 if(!paymentUuid(invoiceId)||!paymentUuid(userId)||!Number.isSafeInteger(amountMinor)||amountMinor<=0)throw Error('Invalid checkout identity');
 return 'uni-invoice-v1:'+invoiceId+':'+userId+':'+amountMinor;
}
