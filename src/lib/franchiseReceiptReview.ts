/** Metadata-only projection of the existing Stripe receipt ledger.
 * Gross evidence is not an invoice, refund reconciliation, or eligible royalty.
 */
export type FranchiseReceiptReview={month:string;matchedCount:number;matchedMinor:number;reviewCount:number;otherTypeCount:number;testCount:number};
const count=(value:unknown):value is number=>typeof value==='number'&&Number.isSafeInteger(value)&&value>=0;
const keys=['version','month','currency','timezone','matched_tuition_count','matched_tuition_minor','review_count','other_type_count','test_count'];
export function parseFranchiseReceiptReview(value:unknown,month:string):FranchiseReceiptReview|null{
 if(!value||typeof value!=='object'||Array.isArray(value)||!/^\d{4}-(0[1-9]|1[0-2])-01$/.test(month))return null;
 const r=value as Record<string,unknown>;
 if(Object.keys(r).length!==keys.length||keys.some(k=>!Object.hasOwn(r,k))||r.version!=='uni-franchise-receipt-review-v1'||r.month!==month||r.currency!=='PKR'||r.timezone!=='Asia/Karachi')return null;
 if(!count(r.matched_tuition_count)||!count(r.review_count)||!count(r.other_type_count)||!count(r.test_count)||typeof r.matched_tuition_minor!=='string'||!/^\d{1,16}$/.test(r.matched_tuition_minor))return null;
 const matchedMinor=Number(r.matched_tuition_minor);
 if(!Number.isSafeInteger(matchedMinor)||(r.matched_tuition_count===0)!==(matchedMinor===0)||matchedMinor<r.matched_tuition_count)return null;
 return {month,matchedCount:r.matched_tuition_count,matchedMinor,reviewCount:r.review_count,otherTypeCount:r.other_type_count,testCount:r.test_count};
}
