import { MAX_MINOR } from './franchisePlanning';

export const monthlyFields = [
 ['classroom_minor','Classroom course receipts'],['hybrid_minor','Hybrid course receipts'],['consultancy_minor','Consultancy income received'],
 ['physical_refunds_minor','Centre / consultancy refunds'],['physical_excluded_minor','Centre taxes and agreed pass-through'],
 ['online_minor','Attributed online receipts'],['online_refunds_minor','Online refunds'],['online_excluded_minor','Online taxes and agreed pass-through'],
 ['rent_minor','Premises rent'],['staff_minor','Local staff'],['lecturer_minor','Central lecturer charges'],['hr_minor','Additional HQ HR charges'],
 ['utilities_minor','Utilities'],['other_minor','Other operating costs'],
] as const;
export type MonthlyKey = typeof monthlyFields[number][0];
export type MonthlyAmounts = Record<MonthlyKey,number>;
export const commercialKinds = [
 ['application','Franchise application'],['kyc','KYC evidence reference'],['interview','Interview record'],['head_lease','Head lease'],
 ['sublease','Sublease'],['franchise_agreement','Franchise agreement'],['territory','Territory and course scope'],
 ['lecturer_service','Lecturer service'],['hr_service','HR service'],['agent_agreement','Agent agreement'],
 ['consultancy','Consultancy agreement'],['inspection','Inspection'],['continuity','Student continuity and exit'],
] as const;
export type CommercialKind=typeof commercialKinds[number][0];
export type CommercialBasis='not_applicable'|'fixed'|'monthly'|'per_student'|'per_hour';
export function monthlyTotals(a:MonthlyAmounts){
 for(const [key] of monthlyFields)if(!Number.isSafeInteger(a[key])||a[key]<0||a[key]>MAX_MINOR)throw Error('Invalid minor-unit amount.');
 const physical=a.classroom_minor+a.hybrid_minor+a.consultancy_minor-a.physical_refunds_minor-a.physical_excluded_minor;
 const online=a.online_minor-a.online_refunds_minor-a.online_excluded_minor;
 if(physical<0||online<0)throw Error('Refunds and exclusions cannot exceed the corresponding income stream.');
 const royalty=Math.floor((physical*2000+5000)/10000),agent=Math.floor((online*500+5000)/10000);
 const expenses=a.rent_minor+a.staff_minor+a.lecturer_minor+a.hr_minor+a.utilities_minor+a.other_minor;
 return {physical,online,royalty,agent,branchRevenue:physical-royalty+agent,hqRevenue:royalty+online-agent,expenses,branchResult:physical-royalty+agent-expenses,separateHqCharges:a.lecturer_minor+a.hr_minor};
}
/** Monthly reporting uses aggregate declared cash figures, not per-transaction
 * settlement rounding. A reconciliation to authoritative provider events remains required. */
export function isClosedMonth(month:string,asOf:string){
 return /^\d{4}-(0[1-9]|1[0-2])-01$/.test(month)&&month.slice(0,7)<asOf.slice(0,7);
}
export function latestReturns<T extends {month_start:string;revision:number}>(rows:T[]){
 const map=new Map<string,T>();
 for(const row of rows)if(!map.has(row.month_start)||map.get(row.month_start)!.revision<row.revision)map.set(row.month_start,row);
 return [...map.values()].sort((a,b)=>b.month_start.localeCompare(a.month_start));
}
export function monthlyCsv(month:string,revision:number,amounts:MonthlyAmounts){
 if(!/^\d{4}-(0[1-9]|1[0-2])-01$/.test(month)||!Number.isSafeInteger(revision)||revision<1)throw Error('Invalid reporting period.');
 const t=monthlyTotals(amounts);
 const lines:[string,string|number][]=[['Status','UNVERIFIED MANUAL RETURN - NOT A SETTLEMENT'],['Currency','PKR'],['Month',month],['Revision',revision],
 ...monthlyFields.map(([key,label])=>[label,(amounts[key]/100).toFixed(2)] as [string,string]),
 ['Eligible centre receipts',(t.physical/100).toFixed(2)],['HQ franchise fee 20%',(t.royalty/100).toFixed(2)],
 ['Online agent commission 5% proposed',(t.agent/100).toFixed(2)],['Branch operating result',(t.branchResult/100).toFixed(2)]];
 return 'Item,Value\n'+lines.map(([a,b])=>a+','+b).join('\n')+'\n';
}
