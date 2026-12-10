import { MAX_MINOR, FRANCHISE_RATE_BPS, ONLINE_AGENT_RATE_BPS } from './franchisePlanning';

export const franchiseChecks = [
 ['operator_kyc','P1','Operator KYC and interview'],
 ['funding','P1','Setup funding and working capital'],
 ['property_legal','P1','Local lease capacity and legal review'],
 ['landlord_consent','P1','Landlord consent and lease evidence'],
 ['agreement','P2','Franchise agreement version and signed evidence'],
 ['territory','P2','Territory and approved course scope'],
 ['payment_mapping','P3','Verified payment and refund attribution'],
 ['settlement','P3','Settlement reconciliation and independent review'],
 ['lecturer','P4','Lecturer cohort allocation and rate agreement'],
 ['hr','P4','HR service agreement and approved hours'],
 ['agent','P5','Agent attribution and commission terms'],
 ['consultancy','P5','Consultancy income evidence'],
 ['academic','P6','Awarding-body and academic approval'],
 ['fitout','P6','Fit-out, equipment and safety inspection'],
 ['staff','P6','Recruitment, safeguarding and training'],
 ['support','P6','Support and marketing operating plan'],
 ['renewal','P7','Lease, agreement renewal and risk review'],
 ['continuity','P8','Student continuity and exit plan'],
 ['release','P8','Independent launch, access and finance acceptance'],
] as const;
export type FranchiseCheck = typeof franchiseChecks[number][0];
export type EvidenceSummary = { id:string; check_key:FranchiseCheck; created_at:string; valid_until:string; };
export type ReviewSummary = { submission_id:string; decision:'accepted_for_planning'|'changes_requested'; };
export function evidenceProgress(submissions:EvidenceSummary[], reviews:ReviewSummary[], today:string) {
 const byCheck = new Map<FranchiseCheck,EvidenceSummary>();
 for (const s of submissions) {
   const current=byCheck.get(s.check_key);
   if (!current || s.created_at>current.created_at || (s.created_at===current.created_at&&s.id>current.id)) byCheck.set(s.check_key,s);
 }
 return franchiseChecks.map(([key,phase,label])=>{
   const evidence=byCheck.get(key),review=reviews.find(r=>r.submission_id===evidence?.id);
   const status=!evidence?'missing':evidence.valid_until<today?'expired':review?.decision==='accepted_for_planning'?'accepted_for_planning':review?.decision==='changes_requested'?'changes_requested':'awaiting_review';
   return {key,phase,label,evidence,status} as const;
 });
}

export type RevenueChannel = 'classroom'|'hybrid'|'consultancy'|'online_agent';
export type DraftEvent = { ref:string; channel:RevenueChannel; kind:'receipt'|'refund'; amountMinor:number; excludedMinor:number; originalRef?:string };
const channels:RevenueChannel[]=['classroom','hybrid','consultancy','online_agent'];
const validRef=(v:string)=>/^[A-Za-z0-9._:-]{1,100}$/.test(v);
const validMinor=(v:number)=>Number.isSafeInteger(v)&&v>=0&&v<=MAX_MINOR;
const rate=(amount:number,bps:number)=>Math.floor((amount*bps+5000)/10000);
/** Offline preview only, never a verified provider event, ledger or payable. 
 * Refunds refer to an original receipt in the same preview; recompute on net
 * original amounts so repeated partial refunds cannot introduce rounding drift.
 */
export function reconcileFranchiseDraft(events:DraftEvent[]) {
 if (events.length>1000) throw Error('Maximum 1,000 preview events.');
 const seen=new Set<string>(), receipts=new Map<string,{channel:RevenueChannel;eligible:number;gross:number;excluded:number}>();
 for(const e of events){
   if(!validRef(e.ref)||seen.has(e.ref)||!channels.includes(e.channel)||!['receipt','refund'].includes(e.kind)||
     !validMinor(e.amountMinor)||e.amountMinor===0||!validMinor(e.excludedMinor)||e.excludedMinor>e.amountMinor) throw Error('Invalid or duplicate payment reference or amount.');
   seen.add(e.ref);
   if(e.kind==='receipt'){
     if(e.originalRef)throw Error('Receipt cannot reference an original payment.');
     receipts.set(e.ref,{channel:e.channel,eligible:e.amountMinor-e.excludedMinor,gross:e.amountMinor,excluded:e.excludedMinor});
   }
 }
 for(const e of events.filter(x=>x.kind==='refund')){
   const original=e.originalRef?receipts.get(e.originalRef):undefined;
   if(!original||original.channel!==e.channel)throw Error('Refund requires a matching original receipt and channel.');
   if(e.amountMinor>original.gross||e.excludedMinor>original.excluded||e.amountMinor-e.excludedMinor>original.eligible)throw Error('Refund exceeds original remaining payment.');
   original.gross-=e.amountMinor;original.excluded-=e.excludedMinor;original.eligible-=e.amountMinor-e.excludedMinor;
 }
 let gross=0,excluded=0,physicalEligible=0,onlineEligible=0,royalty=0,commission=0;
 for(const r of receipts.values()){
   gross+=r.gross;excluded+=r.excluded;
   if(r.channel==='online_agent'){onlineEligible+=r.eligible;commission+=rate(r.eligible,ONLINE_AGENT_RATE_BPS);}
   else{physicalEligible+=r.eligible;royalty+=rate(r.eligible,FRANCHISE_RATE_BPS);}
 }
 return {gross,excluded,physicalEligible,onlineEligible,royalty,commission,branchShare:physicalEligible-royalty+commission,hqShare:royalty+onlineEligible-commission};
}
