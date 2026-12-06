// @vitest-environment node
import {createHmac} from 'node:crypto';
import {describe,expect,it,vi} from 'vitest';
import {approvedPaymentDeployment,stripeKeyMatchesMode,stripeInvoiceCheckoutKey,approvedStripePrice} from '../../supabase/functions/_shared/payment-environment';
import {createAdyenSandboxLink,adyenSignedEvidence} from '../../supabase/functions/_shared/adyen-sandbox';
import {approvedCheckoutUrl,paymentChannels} from '@/lib/finance/paymentChannels';
const testRef='abcdefghijklmnopqrst',liveRef='zyxwvutsrqponmlkjihg';
const attemptId='00000000-0000-4000-8000-000000000001';
const config={
 UNIPATHWAY_PAYMENT_ENVIRONMENT:'test',UNIPATHWAY_PAYMENT_LIVE_PROJECT_REF:liveRef,UNIPATHWAY_PAYMENT_TEST_PROJECT_REF:testRef,
 SUPABASE_URL:'https://'+testRef+'.supabase.co',UNIPATHWAY_ADYEN_SANDBOX_ENABLED:'true',ADYEN_TEST_API_KEY:'fixture-not-a-real-key',ADYEN_TEST_MERCHANT_ACCOUNT:'TestMerchant'
};
const getter=(patch:Record<string,string>={})=>(key:string)=>({...config,...patch} as Record<string,string>)[key];
const attempt={id:attemptId,amountMinor:125025,currency:'PKR',provider:'adyen',mode:'test'} as const;
describe('payment deployment and channels',()=>{
 it('requires an independently verified test project and fixed return origin',()=>{
  expect(approvedPaymentDeployment(getter(),'test')).toEqual({mode:'test',origin:'https://demo.unipathway.pk'});
  for(const patch of [{UNIPATHWAY_PAYMENT_TEST_PROJECT_REF:liveRef,SUPABASE_URL:'https://'+liveRef+'.supabase.co'},{UNIPATHWAY_PAYMENT_ENVIRONMENT:'live'},{SUPABASE_URL:'https://'+testRef+'.supabase.co/foreign'},{UNIPATHWAY_PAYMENT_LIVE_PROJECT_REF:''},{UNIPATHWAY_PAYMENT_TEST_PROJECT_REF:'sthrhcmjypwuorlbscfw',SUPABASE_URL:'https://sthrhcmjypwuorlbscfw.supabase.co'}])expect(approvedPaymentDeployment(getter(patch),'test')).toBeNull();
 });
 it('matches Stripe mode, allowlisted plan and stable invoice retry identity',()=>{
  expect(stripeKeyMatchesMode('sk_test_fixture','test')).toBe(true);
  expect(stripeKeyMatchesMode('sk_live_fixture','test')).toBe(false);
  expect(approvedStripePrice('price_Test','price_Test,price_Other')).toBe(true);
  expect(approvedStripePrice('price_Unlisted','price_Test')).toBe(false);
  expect(stripeInvoiceCheckoutKey(attemptId,attemptId,100)).toBe(stripeInvoiceCheckoutKey(attemptId,attemptId,100));
  expect(stripeInvoiceCheckoutKey(attemptId,attemptId,100)).not.toBe(stripeInvoiceCheckoutKey(attemptId,attemptId,101));
 });
 it('recognises provider redirects without lookalike domains, credentials or mode drift',()=>{
  expect(paymentChannels.map(x=>x.id)).toEqual(['stripe','adyen','raast','bank_transfer','jazzcash','easypaisa','nayapay','sadapay','bank_alfalah']);
  expect(approvedCheckoutUrl('stripe','https://checkout.stripe.com/c/pay/cs_test')).not.toBeNull();
  expect(approvedCheckoutUrl('adyen','https://test.adyen.link/PLTEST','test')).not.toBeNull();
  expect(approvedCheckoutUrl('adyen','https://test.adyen.link/PLTEST','live')).toBeNull();
  for(const url of ['https://checkout.stripe.com.attacker.invalid/pay','https://x@checkout.stripe.com/pay','http://checkout.stripe.com/pay','https://checkout.stripe.com:444/pay'])expect(approvedCheckoutUrl('stripe',url)).toBeNull();
 });
});
describe('Adyen sandbox transport',()=>{
 it('creates an idempotent provider-hosted link from the reserved paisa amount',async()=>{
  const expiry=new Date(Date.now()+60000).toISOString();
  const fetcher=vi.fn(async()=>new Response(JSON.stringify({id:'PLTEST123',url:'https://test.adyen.link/PLTEST123',expiresAt:expiry}),{status:201}));
  const receipt=await createAdyenSandboxLink(getter(),attempt,fetcher as unknown as typeof fetch);
  expect(receipt).toMatchObject({attemptId,amountMinor:125025,status:'checkout_created',currency:'PKR',mode:'test'});
  const [url,request]=fetcher.mock.calls[0] as unknown as [string,RequestInit];
  expect(url).toBe('https://checkout-test.adyen.com/v72/paymentLinks');
  expect(request.headers).toMatchObject({'Idempotency-Key':attemptId});
  expect(JSON.parse(String(request.body))).toMatchObject({merchantAccount:'TestMerchant',amount:{value:125025,currency:'PKR'},reference:'uni-test-'+attemptId,reusable:false,returnUrl:'https://demo.unipathway.pk/student/finance?payment=success'});
 });
 it('never calls Adyen if the test boundary or reservation is invalid',async()=>{
  const f=vi.fn();
  await expect(createAdyenSandboxLink(getter({UNIPATHWAY_ADYEN_SANDBOX_ENABLED:'false'}),attempt,f)).rejects.toThrow();
  await expect(createAdyenSandboxLink(getter(),{...attempt,amountMinor:1.5},f)).rejects.toThrow();
  await expect(createAdyenSandboxLink(getter({SUPABASE_URL:'https://'+liveRef+'.supabase.co'}),attempt,f)).rejects.toThrow();
  expect(f).not.toHaveBeenCalled();
 });
 it('rejects an untrusted provider redirect or malformed receipt',async()=>{
  const f=vi.fn(async()=>new Response(JSON.stringify({id:'PLTEST123',url:'https://test.adyen.link.attacker.invalid/pay',expiresAt:new Date(Date.now()+60000).toISOString()}),{status:201}));
  await expect(createAdyenSandboxLink(getter(),attempt,f as unknown as typeof fetch)).rejects.toThrow(/destination/);
 });
});
describe('Adyen signed standard webhook evidence',()=>{
 const key='ab'.repeat(32),reference='uni-test-'+attemptId;
 const make=(eventCode='AUTHORISATION')=>{
  const row={pspReference:'PSP123',originalReference:'',merchantAccountCode:'TestMerchant',merchantReference:reference,amount:{value:125025,currency:'PKR'},eventCode,success:'true',additionalData:{hmacSignature:''}};
  row.additionalData.hmacSignature=createHmac('sha256',Buffer.from(key,'hex')).update(['PSP123','','TestMerchant',reference,'125025','PKR',eventCode,'true'].join(':')).digest('base64');
  return row;
 };
 it.each(['AUTHORISATION','CAPTURE','REFUND','CAPTURE_FAILED'])('verifies signed %s evidence without claiming bank settlement',async code=>{
  expect(await adyenSignedEvidence(make(code),key,'TestMerchant',reference)).toMatchObject({eventCode:code,amountMinor:125025,settled:false});
 });
 it('rejects tampering, mismatched merchant and reference',async()=>{
  const item=make();item.amount.value++;
  await expect(adyenSignedEvidence(item,key,'TestMerchant',reference)).rejects.toThrow(/signature/);
  await expect(adyenSignedEvidence(make(),key,'OtherMerchant',reference)).rejects.toThrow();
  await expect(adyenSignedEvidence(make(),key,'TestMerchant','other-reference')).rejects.toThrow();
 });
});
