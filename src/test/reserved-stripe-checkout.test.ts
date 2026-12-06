// @vitest-environment node
import {describe,expect,it,vi} from 'vitest';
import {openReservedStripeCheckout,verifiedStripeSession,verifiedAttempt,type InvoiceAttemptRequest} from '../../supabase/functions/_shared/invoice-attempt-gateway';

const uuid=(n:number)=>'d4200000-0000-4000-8000-'+String(n).padStart(12,'0');
const expected:InvoiceAttemptRequest={invoiceId:uuid(1),tenantId:uuid(2),studentId:uuid(3),amountMinor:125025,mode:'test'};
const attemptId=uuid(4),now=Date.parse('2026-12-06T06:00:00Z'),expiresAt=new Date(now+3600000).toISOString(),reference='cs_test_Valid123';
const reserved={id:attemptId,invoice_id:expected.invoiceId,tenant_id:expected.tenantId,student_id:expected.studentId,amount_minor:expected.amountMinor,currency:'PKR',provider:'stripe',mode:'test',status:'reserved',created_at:new Date(now).toISOString(),provider_reference:null,provider_expires_at:null};
const bound={...reserved,status:'checkout_created',provider_reference:reference,provider_expires_at:expiresAt};
const session={id:reference,livemode:false,mode:'payment',status:'open',payment_status:'unpaid',currency:'pkr',amount_total:expected.amountMinor,client_reference_id:attemptId,metadata:{payment_attempt_id:attemptId,invoice_id:expected.invoiceId,tenant_id:expected.tenantId,paid_by:expected.studentId},expires_at:(now+3600000)/1000,url:'https://checkout.stripe.com/c/pay/'+reference+'#fragment'};
const harness=(attempt=reserved)=>{
 const rpc=vi.fn().mockResolvedValueOnce({data:attempt,error:null}).mockResolvedValueOnce({data:bound,error:null});
 const transport={create:vi.fn().mockResolvedValue(session),retrieve:vi.fn().mockResolvedValue(session)};
 return {rpc,transport,open:()=>openReservedStripeCheckout(rpc,expected,transport,now)};
};
describe('durable Stripe checkout gateway',()=>{
 it('reserves, creates with a stable attempt key, and binds before returning the checkout URL',async()=>{
  const h=harness();expect(await h.open()).toEqual({provider:'stripe',mode:'test',url:session.url,attemptId});
  expect(h.rpc).toHaveBeenNthCalledWith(1,'reserve_unipathway_invoice_payment',{p_invoice:expected.invoiceId,p_tenant:expected.tenantId,p_student:expected.studentId,p_provider:'stripe',p_mode:'test',p_amount_minor:expected.amountMinor});
  expect(h.transport.create).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({id:attemptId}),'uni-invoice-attempt-v1:'+attemptId);
  expect(h.rpc).toHaveBeenNthCalledWith(2,'bind_unipathway_invoice_checkout',{p_attempt:attemptId,p_provider:'stripe',p_mode:'test',p_reference:reference,p_expires_at:expiresAt});
  expect(h.transport.retrieve).not.toHaveBeenCalled();
  expect(h.rpc.mock.invocationCallOrder[0]).toBeLessThan(h.transport.create.mock.invocationCallOrder[0]);
  expect(h.rpc.mock.invocationCallOrder[1]).toBeGreaterThan(h.transport.create.mock.invocationCallOrder[0]);
 });
 it('retrieves only the already-bound checkout on retry',async()=>{
  const h=harness(bound as unknown as typeof reserved);await h.open();
  expect(h.transport.retrieve).toHaveBeenCalledExactlyOnceWith(reference);expect(h.transport.create).not.toHaveBeenCalled();
 });
 it('fails closed on missing or mismatched reservation and performs no provider calls',async()=>{
  for(const data of [null,{...reserved,amount_minor:1},{...reserved,tenant_id:uuid(9)},{...reserved,provider:'adyen'},{...reserved,mode:'live'},{...reserved,status:'settled'}]){
   const h=harness();h.rpc.mockReset().mockResolvedValue({data,error:null});
   await expect(h.open()).rejects.toThrow();
   expect(h.transport.create).not.toHaveBeenCalled();expect(h.transport.retrieve).not.toHaveBeenCalled();
  }
 });
 it('does not expose checkout when binding fails or returns another receipt',async()=>{
  for(const result of [{data:null,error:{code:'offline'}},{data:{...bound,id:uuid(99)},error:null}]){
   const h=harness();h.rpc.mockReset().mockResolvedValueOnce({data:reserved,error:null}).mockResolvedValueOnce(result);
   await expect(h.open()).rejects.toThrow(/receipt|binding/);
   expect(h.transport.create).toHaveBeenCalledTimes(1);
   expect(h.rpc).toHaveBeenCalledTimes(2);
  }
 });
 it('rejects unpaid/expired or mismatched provider states, preserving the reservation',()=>{
  const attempt=verifiedAttempt(reserved,expected,'stripe');
  for(const row of [{...session,amount_total:1},{...session,currency:'usd'},{...session,livemode:true},{...session,status:'expired'},{...session,payment_status:'paid'},{...session,expires_at:now/1000},{...session,client_reference_id:uuid(9)},{...session,metadata:{...session.metadata,paid_by:uuid(9)}},{...session,url:'https://checkout.stripe.com.attacker.invalid/pay'}]){
   expect(()=>verifiedStripeSession(row,attempt,expected,now)).toThrow();
  }
 });
});
