// @vitest-environment node
import {describe,expect,it,vi} from 'vitest';
import {openReservedAdyenSandboxCheckout} from '../../supabase/functions/_shared/adyen-sandbox';
import type {InvoiceAttemptRequest} from '../../supabase/functions/_shared/invoice-attempt-gateway';

const uuid=(n:number)=>'d4200000-0000-4000-8000-'+String(n).padStart(12,'0');
const expected:InvoiceAttemptRequest={invoiceId:uuid(1),tenantId:uuid(2),studentId:uuid(3),amountMinor:125025,mode:'test'};
const attemptId=uuid(4),linkId='PLTEST123',expiresAt=new Date(Date.now()+3600000).toISOString();
const url='https://test.adyen.link/'+linkId;
const config:Record<string,string>={UNIPATHWAY_PAYMENT_ENVIRONMENT:'test',UNIPATHWAY_PAYMENT_LIVE_PROJECT_REF:'zyxwvutsrqponmlkjihg',UNIPATHWAY_PAYMENT_TEST_PROJECT_REF:'abcdefghijklmnopqrst',SUPABASE_URL:'https://abcdefghijklmnopqrst.supabase.co',UNIPATHWAY_ADYEN_SANDBOX_ENABLED:'true',UNIPATHWAY_PAYMENT_RESERVATION_APPROVED:'true',ADYEN_TEST_API_KEY:'fixture',ADYEN_TEST_MERCHANT_ACCOUNT:'TestMerchant'};
const reserved={id:attemptId,invoice_id:expected.invoiceId,tenant_id:expected.tenantId,student_id:expected.studentId,amount_minor:expected.amountMinor,currency:'PKR',provider:'adyen',mode:'test',status:'reserved',created_at:new Date().toISOString(),provider_reference:null,provider_expires_at:null};
const bound={...reserved,status:'checkout_created',provider_reference:linkId,provider_expires_at:expiresAt};
const details={id:linkId,url,expiresAt,merchantAccount:'TestMerchant',reference:'uni-test-'+attemptId,amount:{value:expected.amountMinor,currency:'PKR'},status:'active'};
const response=(data:unknown)=>new Response(JSON.stringify(data),{status:200});
function harness(attempt:unknown=reserved,row:unknown=details,patch:Record<string,string>={}){
 const rpc=vi.fn().mockResolvedValueOnce({data:attempt,error:null}).mockResolvedValueOnce({data:bound,error:null});
 const transport=vi.fn(async (_url:string,init:RequestInit)=>response(init.method==='POST'?{id:linkId,url,expiresAt}:row));
 const get=(key:string)=>({...config,...patch})[key];
 return {rpc,transport,open:(request=expected)=>openReservedAdyenSandboxCheckout(get,rpc,request,transport as unknown as typeof fetch)};
}
describe('reserved Adyen test checkout',()=>{
 it('reserves before POST, independently retrieves details and binds before exposing the URL',async()=>{
  const h=harness();expect(await h.open()).toEqual({provider:'adyen',mode:'test',url,attemptId});
  expect(h.rpc).toHaveBeenNthCalledWith(1,'reserve_unipathway_invoice_payment',{p_invoice:expected.invoiceId,p_tenant:expected.tenantId,p_student:expected.studentId,p_provider:'adyen',p_mode:'test',p_amount_minor:expected.amountMinor});
  expect(h.transport).toHaveBeenCalledTimes(2);
  expect(h.transport.mock.calls[0][1].headers).toMatchObject({'Idempotency-Key':attemptId});
  expect(h.transport.mock.calls[1][0]).toBe('https://checkout-test.adyen.com/v72/paymentLinks/'+linkId);
  expect(h.transport.mock.calls[1][1].method).toBe('GET');
  expect(h.rpc).toHaveBeenNthCalledWith(2,'bind_unipathway_invoice_checkout',{p_attempt:attemptId,p_provider:'adyen',p_mode:'test',p_reference:linkId,p_expires_at:expiresAt});
  expect(h.rpc.mock.invocationCallOrder[0]).toBeLessThan(h.transport.mock.invocationCallOrder[0]);
  expect(h.rpc.mock.invocationCallOrder[1]).toBeGreaterThan(h.transport.mock.invocationCallOrder[1]);
 });
 it('retrieves only the stored link on retry',async()=>{
  const h=harness(bound);await h.open();
  expect(h.transport).toHaveBeenCalledTimes(1);
  expect(h.transport.mock.calls[0][1].method).toBe('GET');
 });
 it('blocks live projects, unapproved environments and invalid invoices before reserving or calling Adyen',async()=>{
  for(const patch of [{UNIPATHWAY_PAYMENT_RESERVATION_APPROVED:'false'},{UNIPATHWAY_ADYEN_SANDBOX_ENABLED:'false'},{SUPABASE_URL:'https://zyxwvutsrqponmlkjihg.supabase.co'},{UNIPATHWAY_PAYMENT_ENVIRONMENT:'live'}]){
   const h=harness(reserved,details,patch);await expect(h.open()).rejects.toThrow();expect(h.rpc).not.toHaveBeenCalled();expect(h.transport).not.toHaveBeenCalled();
  }
  const h=harness();await expect(h.open({...expected,mode:'live'})).rejects.toThrow();expect(h.rpc).not.toHaveBeenCalled();
 });
 it('never initiates Adyen when reservation belongs to another provider or invoice',async()=>{
  for(const attempt of [null,{...reserved,provider:'stripe'},{...reserved,student_id:uuid(9)},{...reserved,amount_minor:1}]){
   const h=harness(attempt);await expect(h.open()).rejects.toThrow();expect(h.transport).not.toHaveBeenCalled();
  }
 });
 it('rejects paid, pending, expired, reusable, foreign or altered details without binding or opening a new link',async()=>{
  for(const row of [{...details,status:'completed'},{...details,status:'paymentPending'},{...details,status:'expired'},{...details,reusable:true},{...details,amount:{value:1,currency:'PKR'}},{...details,merchantAccount:'Other'},{...details,reference:'other'},{...details,url:'https://test.adyen.link/PLOTHER'},{...details,expiresAt:new Date(0).toISOString()},{...details,expiresAt:new Date(Date.now()+7200000).toISOString()}]){
   const h=harness(bound,row);await expect(h.open()).rejects.toThrow();expect(h.transport).toHaveBeenCalledTimes(1);expect(h.rpc).toHaveBeenCalledTimes(1);
  }
 });
 it('withholds the URL if the database cannot bind the receipt',async()=>{
  const h=harness();h.rpc.mockReset().mockResolvedValueOnce({data:reserved,error:null}).mockResolvedValueOnce({data:null,error:{code:'offline'}});
  await expect(h.open()).rejects.toThrow(/receipt/);
  expect(h.transport).toHaveBeenCalledTimes(2);
 });
});
