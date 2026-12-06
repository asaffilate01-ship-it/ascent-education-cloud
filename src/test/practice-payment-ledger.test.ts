import {describe,expect,it} from 'vitest';
import {applyPracticePayment,newPracticePayments,practiceBalance,type PracticePaymentState} from '@/lib/finance/practicePayments';
describe('split payer practice ledger',()=>{
 it('reserves pending funds, verifies card only after authorisation, and rejects stale actions',()=>{
  let state=newPracticePayments();const invoice=state.invoices[1];
  const submit={kind:'submit',role:'student',invoiceId:invoice.id,channel:'adyen',amount:'10000',payer:'student'} as const;
  const result=applyPracticePayment(state,submit);expect(result.ok).toBe(true);state=result.state;
  const receipt=state.receipts[0];expect(practiceBalance(state,invoice,'student')).toMatchObject({due:1000000,pending:1000000,available:0,verified:0});
  expect(applyPracticePayment(state,submit).ok).toBe(false);
  expect(applyPracticePayment(state,{kind:'verify',role:'finance_officer',receiptId:receipt.id,revision:0}).ok).toBe(false);
  expect(applyPracticePayment(state,{kind:'authorise',role:'student',receiptId:receipt.id,revision:0}).ok).toBe(false);
  state=applyPracticePayment(state,{kind:'authorise',role:'finance_officer',receiptId:receipt.id,revision:0}).state;
  expect(practiceBalance(state,invoice,'student').due).toBe(1000000);
  expect(applyPracticePayment(state,{kind:'verify',role:'finance_officer',receiptId:receipt.id,revision:0}).ok).toBe(false);
  state=applyPracticePayment(state,{kind:'verify',role:'finance_officer',receiptId:receipt.id,revision:1}).state;
  expect(practiceBalance(state,invoice,'student').due).toBe(0);
  expect(practiceBalance(state,invoice,'guardian').due).toBe(500000);
  expect(practiceBalance(state,invoice,'sponsor').due).toBe(300000);
 });
 it('handles separate Raast and sponsor receipts without pooling or overpaying allocations',()=>{
  let state:PracticePaymentState=newPracticePayments();const invoice=state.invoices[1];
  const command={kind:'submit',role:'parent_guardian',invoiceId:invoice.id,channel:'raast',amount:'5000',payer:'guardian'} as const;
  expect(applyPracticePayment(state,{...command,role:'student'}).ok).toBe(false);
  expect(applyPracticePayment(state,{...command,amount:'5000.01'}).ok).toBe(false);
  expect(applyPracticePayment(state,{...command,amount:'1.001'}).ok).toBe(false);
  state=applyPracticePayment(state,command).state;
  state=applyPracticePayment(state,{kind:'reject',role:'finance_officer',receiptId:state.receipts[0].id,revision:0}).state;
  expect(practiceBalance(state,invoice,'guardian').available).toBe(500000);
  state=applyPracticePayment(state,command).state;
  state=applyPracticePayment(state,{kind:'verify',role:'finance_officer',receiptId:state.receipts[0].id,revision:0}).state;
  expect(practiceBalance(state,invoice,'guardian').due).toBe(0);
  state=applyPracticePayment(state,{kind:'submit',role:'finance_officer',invoiceId:invoice.id,channel:'bank_transfer',amount:'3000',payer:'sponsor'}).state;
  expect(practiceBalance(state,invoice,'sponsor').due).toBe(300000);
  expect(newPracticePayments().receipts).toEqual([]);
 });
 it('only finance may add another balanced fictional invoice',()=>{
  const initial=newPracticePayments();
  expect(applyPracticePayment(initial,{kind:'add_invoice',role:'student'}).ok).toBe(false);
  const added=applyPracticePayment(initial,{kind:'add_invoice',role:'finance_officer'});
  expect(added.ok).toBe(true);expect(added.state.invoices).toHaveLength(4);
  for(const i of added.state.invoices)expect(i.student+i.guardian+i.sponsor).toBe(i.total);
 });
});
