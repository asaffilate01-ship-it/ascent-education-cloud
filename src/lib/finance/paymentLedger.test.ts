import {describe,it,expect} from 'vitest';
import {validatePaymentPage,paymentException,summarisePaymentPage,paymentColumns,displayPaymentAmount} from './paymentLedger';
const base={id:'payment-1',tenant_id:'centre-a',invoice_id:'invoice-1',amount:'25.10',method:'bank_transfer',reference_number:'receipt-1',status:'pending',created_at:'2026-12-09T08:00:00Z',verified_at:null};
const scope={tenant:'centre-a',source:'invoice' as const,status:'all',page:0};
const parse=(data:unknown,count=1)=>validatePaymentPage({data,count,error:null},scope);
describe('finance ledger receipts',()=>{
 it('preserves exact minor units and distinguishes review from recorded verification',()=>{
 const result=parse([base])!;
 expect(result.rows[0].amountMinor).toBe(2510);
 expect(displayPaymentAmount(result.rows[0],'invoice')).toBe('PKR 25.10');
 expect(paymentException(result.rows[0],'invoice')).toBe('Awaiting independent verification');
 expect(summarisePaymentPage(result.rows,'invoice')).toEqual({shown:1,review:1,recordedComplete:0});
 });
 it('rejects foreign or duplicate records, invalid amounts, missing dates and impossible counts',()=>{
 for(const row of [{...base,tenant_id:'other'},{...base,amount:'1.234'},{...base,amount:-1},{...base,status:'settled'},{...base,created_at:'bad'},{...base,invoice_id:null}])expect(parse([row])).toBeNull();
 expect(parse([base,base],2)).toBeNull();expect(parse([base],0)).toBeNull();
 expect(parse([],0)).toEqual({rows:[],count:0});
 });
 it('treats missing verification evidence as a review flag',()=>{
 const result=parse([{...base,status:'verified',reference_number:null}])!;
 expect(paymentException(result.rows[0],'invoice')).toBe('Verification time missing');
 expect(summarisePaymentPage(result.rows,'invoice')).toEqual({shown:1,review:1,recordedComplete:1});
 });
 it('keeps institutional amounts and references separate and excludes unnecessary banking fields',()=>{
 const row={...base,status:'settled',currency:'USD',reference_number:null,bank_reference:'bank-1'};
 const r=validatePaymentPage({data:[row],count:1,error:null},{...scope,source:'institutional'})!;
 expect(displayPaymentAmount(r.rows[0],'institutional')).toBe('USD 25.10');
 expect(paymentException(r.rows[0],'institutional')).toBeNull();
 for(const columns of Object.values(paymentColumns))expect(columns).not.toMatch(/sender_account|receipt_url|notes|metadata/);
 });
});
