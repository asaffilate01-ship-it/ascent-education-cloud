import {describe,it,expect} from 'vitest';
import {readRecovery,recoveryReason,recoveryAmount,type RecoveryItem} from './paymentRecovery';
const id=(n:number)=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const scope={tenant:id(1),actor:id(2),role:'finance_officer' as const};
const row:RecoveryItem={id:id(3),invoice_id:id(4),provider:'stripe',mode:'test',status:'reserved',amount_minor:'125025',currency:'PKR',created_at:'2026-12-09T08:00:00Z',provider_expires_at:null};
const receipt={version:'unipathway-payment-recovery-v1',...scope,items:[row]};
describe('payment recovery projection',()=>{
 it('requires exact scope, separates modes and preserves integer paisa',()=>{
  expect(readRecovery(receipt,scope)).toEqual([row]);
  expect(recoveryAmount(row.amount_minor)).toBe('PKR 1,250.25');
  expect(recoveryAmount('1')).toBe('PKR 0.01');
  expect(recoveryReason(row,Date.parse('2026-12-09T08:11:00Z'))).toContain('Uncertain');
  expect(recoveryReason({...row,status:'checkout_created',provider_expires_at:'2026-12-09T09:00:00Z'},Date.parse('2026-12-09T09:01:00Z'))).toContain('terminal provider outcome required');
 });
 it('rejects foreign, duplicate, malformed or sensitive receipts',()=>{
  for(const v of [null,{...receipt,tenant:id(9)},{...receipt,actor:id(9)},{...receipt,role:'student'},{...receipt,items:[row,row]},{...receipt,items:[row,{...row,id:id(5)}]},{...receipt,items:[{...row,student_id:id(8)}]},{...receipt,items:[{...row,provider_reference:'private'}]},{...receipt,items:[{...row,amount_minor:'1.25'}]},{...receipt,items:[{...row,amount_minor:'9007199254740992'}]},{...receipt,items:[{...row,status:'settled'}]},{...receipt,items:[{...row,status:'checkout_created'}]}])expect(readRecovery(v,scope)).toBeNull();
 });
});
