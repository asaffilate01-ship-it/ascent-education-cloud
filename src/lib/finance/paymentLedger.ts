/** Finance ledger metadata is not proof of bank settlement. */
export type PaymentSource='invoice'|'institutional';
export const PAGE_SIZE=25;
export const paymentStatuses:Record<PaymentSource,readonly string[]>={invoice:['pending','verified','rejected'],institutional:['initiated','pending','authorised','settled','failed','reversed','refunded']};
export const paymentColumns:Record<PaymentSource,string>={
 invoice:'id,tenant_id,invoice_id,amount,method,reference_number,status,created_at,verified_at',
 institutional:'id,tenant_id,amount:amount_pkr,method:payment_rail,reference_number:provider_reference,status,created_at:initiated_at,currency,bank_reference'
};
export type LedgerPayment={id:string;tenant_id:string;invoice_id?:string;amount:number;amountMinor:number;method:string;reference_number:string|null;status:string;created_at:string;verified_at?:string|null;currency?:string;bank_reference?:string|null};
export type LedgerReceipt={rows:LedgerPayment[];count:number};
const identifier=(x:unknown):x is string=>typeof x==='string'&&x.length>0&&x.length<=160&&!Array.from(x).some(c=>c.charCodeAt(0)<32);
const bounded=(x:unknown,max:number):x is string=>typeof x==='string'&&x.length<=max;
const ref=(x:unknown)=>x===null||bounded(x,1000);
const timestamp=(x:unknown):x is string=>typeof x==='string'&&x.length<=64&&Number.isFinite(Date.parse(x))&&/(Z|[+-]\d\d:\d\d)$/.test(x);
function minorUnits(v:unknown):number|null{
 const raw=typeof v==='number'&&Number.isFinite(v)?String(v):typeof v==='string'?v:'';
 if(!/^(?:0|[1-9]\d{0,11})(?:\.\d{1,2})?$/.test(raw))return null;
 const [whole,fraction='']=raw.split('.');
 const amount=Number(whole)*100+Number(fraction.padEnd(2,'0'));
 return Number.isSafeInteger(amount)?amount:null;
}
export function validatePaymentPage(response:unknown,scope:{tenant:string;source:PaymentSource;status:string;page:number}):LedgerReceipt|null{
 if(!response||typeof response!=='object'||Array.isArray(response))return null;
 const r=response as Record<string,unknown>;
 if(r.error||!Array.isArray(r.data)||r.data.length>PAGE_SIZE||typeof r.count!=='number'||!Number.isSafeInteger(r.count)||r.count<0||r.count<scope.page*PAGE_SIZE+r.data.length&&r.data.length>0)return null;
 if(!Number.isSafeInteger(scope.page)||scope.page<0||(scope.status!=='all'&&!paymentStatuses[scope.source].includes(scope.status)))return null;
 const rows:LedgerPayment[]=[],seen=new Set<string>();
 for(const item of r.data){
  if(!item||typeof item!=='object'||Array.isArray(item))return null;
  const x=item as Record<string,unknown>,amount=minorUnits(x.amount);
  if(!identifier(x.id)||seen.has(x.id)||x.tenant_id!==scope.tenant||amount===null||!identifier(x.method)||!ref(x.reference_number)||typeof x.status!=='string'||!paymentStatuses[scope.source].includes(x.status)||(scope.status!=='all'&&x.status!==scope.status)||!timestamp(x.created_at))return null;
  const base={id:x.id,tenant_id:scope.tenant,amount:amount/100,amountMinor:amount,method:x.method,reference_number:x.reference_number as string|null,status:x.status,created_at:x.created_at};
  if(scope.source==='invoice'){
   if(!identifier(x.invoice_id)||(x.verified_at!==null&&!timestamp(x.verified_at)))return null;
   rows.push({...base,invoice_id:x.invoice_id,verified_at:x.verified_at as string|null});
  }else{
   if(typeof x.currency!=='string'||!(/^[A-Z]{3}$/).test(x.currency)||!ref(x.bank_reference))return null;
   rows.push({...base,currency:x.currency,bank_reference:x.bank_reference as string|null});
  }
  seen.add(x.id);
 }
 return {rows,count:r.count};
}
export function paymentException(row:LedgerPayment,source:PaymentSource):string|null{
 if(source==='invoice'){
  if(row.status==='pending')return 'Awaiting independent verification';
  if(row.status==='rejected')return 'Rejected payment record';
  if(row.status==='verified'&&!row.verified_at)return 'Verification time missing';
  if(row.status==='verified'&&!row.reference_number)return 'Verified record has no reference';
  return null;
 }
 if(['initiated','pending','authorised'].includes(row.status))return 'Not recorded as settled';
 if(['failed','reversed','refunded'].includes(row.status))return 'Review '+row.status+' transaction';
 if(row.status==='settled'&&!row.reference_number&&!row.bank_reference)return 'Settlement reference missing';
 return null;
}
export function summarisePaymentPage(rows:readonly LedgerPayment[],source:PaymentSource){
 return {shown:rows.length,review:rows.filter(row=>paymentException(row,source)!==null).length,recordedComplete:rows.filter(row=>row.status===(source==='invoice'?'verified':'settled')).length};
}
export const displayPaymentAmount=(row:LedgerPayment,source:PaymentSource)=>`${source==='invoice'?'PKR':row.currency} ${row.amount.toLocaleString('en-PK',{minimumFractionDigits:2,maximumFractionDigits:2})}`;
