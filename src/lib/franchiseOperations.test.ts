import { describe, it, expect } from 'vitest';
import { evidenceProgress, reconcileFranchiseDraft, type DraftEvent } from './franchiseOperations';
const receipt:DraftEvent={ref:'r1',channel:'classroom',kind:'receipt',amountMinor:10001,excludedMinor:1};
const agent:DraftEvent={ref:'a1',channel:'online_agent',kind:'receipt',amountMinor:20000,excludedMinor:0};
describe('franchise operating review',()=>{
 it('separates the online agent stream and never double charges royalties',()=>{
   const s=reconcileFranchiseDraft([receipt,agent]);expect(s.royalty).toBe(2000);expect(s.commission).toBe(1000);
   expect(s.hqShare+s.branchShare).toBe(s.gross-s.excluded);
 });
 it('recomputes net receipt rounding after partial refunds regardless of order',()=>{
   const refund:DraftEvent={ref:'f1',channel:'classroom',kind:'refund',originalRef:'r1',amountMinor:5000,excludedMinor:0};
   expect(reconcileFranchiseDraft([refund,receipt]).royalty).toBe(1000);
   expect(reconcileFranchiseDraft([receipt,refund,{...refund,ref:'f2'}]).royalty).toBe(0);
   expect(()=>reconcileFranchiseDraft([receipt,refund,{...refund,ref:'f2',amountMinor:5001}])).toThrow();
 });
 it('rejects duplicate references, orphan refunds, channel mismatch and invalid exclusions',()=>{
   expect(()=>reconcileFranchiseDraft([receipt,receipt])).toThrow();
   expect(()=>reconcileFranchiseDraft([{...receipt,kind:'refund',originalRef:'missing'}])).toThrow();
   expect(()=>reconcileFranchiseDraft([receipt,{...agent,kind:'refund',originalRef:'r1'}])).toThrow();
   expect(()=>reconcileFranchiseDraft([{...receipt,excludedMinor:10002}])).toThrow();
 });
 it('never lets an old accepted submission conceal a newer or expired one',()=>{
   const old={id:'1',check_key:'operator_kyc' as const,created_at:'2026-12-01',valid_until:'2027-01-01'};
   const fresh={...old,id:'2',created_at:'2026-12-02'};
   const review={submission_id:'1',decision:'accepted_for_planning' as const};
   expect(evidenceProgress([old],[review],'2026-12-10')[0].status).toBe('accepted_for_planning');
   expect(evidenceProgress([old,fresh],[review],'2026-12-10')[0].status).toBe('awaiting_review');
   expect(evidenceProgress([old],[review],'2027-01-02')[0].status).toBe('expired');
   expect(evidenceProgress([],[],'2026-12-10').every(x=>x.status==='missing')).toBe(true);
 });
});
