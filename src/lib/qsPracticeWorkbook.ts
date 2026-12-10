import {practiceBOQ} from './quantitySurveying';

/** Fictional educational quantities and rates only. Nothing here is a live project. */
export const qsScenarioItems=[
 {id:'excavation',description:'Excavation',unit:'m³',quantity:'12',rate:'1800',allowance:'0'},
 {id:'concrete',description:'Concrete',unit:'m³',quantity:'8.5',rate:'16500',allowance:'5'},
 {id:'blockwork',description:'Blockwork',unit:'m²',quantity:'42',rate:'2100',allowance:'5'},
 {id:'plaster',description:'Plaster finish',unit:'m²',quantity:'84',rate:'420',allowance:'3'},
 {id:'insulation',description:'Insulation',unit:'m²',quantity:'35',rate:'950',allowance:'5'}
] as const;
export type QSItemId=typeof qsScenarioItems[number]['id'];
export type QSLine={id:QSItemId;quantity:string;rate:string;allowance:string};
export type QSBudgetDraft={lines:QSLine[];budget:string};
export const freshQSScenario=():QSBudgetDraft=>({lines:qsScenarioItems.map(({id,quantity,rate,allowance})=>({id,quantity,rate,allowance})),budget:'350000'});
const MAX_MINOR=BigInt(Number.MAX_SAFE_INTEGER);
const fixedMoney=(s:unknown):number|null=>{
 if(typeof s!=='string'||!/^(?:0|[1-9]\d{0,8})(?:\.\d{1,2})?$/.test(s))return null;
 const [whole,fraction='']=s.split('.');
 return Number(whole)*100+Number(fraction.padEnd(2,'0'));
};
export const formatQSMoney=(minor:number)=>{
 if(!Number.isSafeInteger(minor))throw Error('Invalid minor-unit total');
 const n=BigInt(minor),a=n<0n?-n:n;
 return (n<0n?'-':'')+'PKR '+(a/100n).toLocaleString('en-PK')+'.'+String(a%100n).padStart(2,'0');
};
export function qsWorkbook(draft:QSBudgetDraft){
 if(!draft||!Array.isArray(draft.lines)||draft.lines.length!==qsScenarioItems.length)return null;
 const budget=fixedMoney(draft.budget);
 if(budget===null)return null;
 let base=0n,total=0n;
 const rows=[];
 for(const template of qsScenarioItems){
  const candidates=draft.lines.filter(l=>l?.id===template.id);
  if(candidates.length!==1)return null;
  const line=candidates[0];
  if(typeof line.quantity!=='string'||typeof line.rate!=='string'||typeof line.allowance!=='string')return null;
  const result=practiceBOQ(line.quantity,line.rate,line.allowance);
  if(!result)return null;
  base+=BigInt(result.baseMinor);total+=BigInt(result.totalMinor);
  if(base>MAX_MINOR||total>MAX_MINOR)return null;
  rows.push({...template,quantity:line.quantity,rate:line.rate,allowance:line.allowance,...result});
 }
 const variance=BigInt(budget)-total;
 if(variance>MAX_MINOR||variance< -MAX_MINOR)return null;
 return {rows,baseMinor:Number(base),allowanceMinor:Number(total-base),totalMinor:Number(total),budgetMinor:budget,varianceMinor:Number(variance)};
}
export function qsPracticeSummary(draft:QSBudgetDraft){
 const result=qsWorkbook(draft);
 if(!result)return null;
 return [
  'UniPathway — fictional QS practice workbook',
  'Education only; not a tender, certified valuation, quotation or approved assessment.',
  ...result.rows.map((r,i)=>[i+1,r.description,r.quantity+' '+r.unit,'rate '+r.rate+' PKR','allowance '+r.allowance+'%',formatQSMoney(r.totalMinor)].join(' | ')),
  'Base total: '+formatQSMoney(result.baseMinor),
  'Illustrative material allowance: '+formatQSMoney(result.allowanceMinor),
  'Illustrative cost plan: '+formatQSMoney(result.totalMinor),
  'Fictional budget: '+formatQSMoney(result.budgetMinor),
  'Budget less estimate: '+formatQSMoney(result.varianceMinor),
  'Excludes taxes, preliminaries, contractor margin, risk, financing and contract deductions. Obtain tutor review before using learning evidence.'
 ].join('\n');
}

/** Compare the current fictional estimate with the original teaching example.
 * Positive line deltas are cost increases. Shares use the current cost plan,
 * with no ratio shown when all rates are zero.
 */
export function qsScenarioComparison(draft:QSBudgetDraft){
 const current=qsWorkbook(draft),baseline=qsWorkbook(freshQSScenario());
 if(!current||!baseline)return null;
 return {
  deltaMinor:current.totalMinor-baseline.totalMinor,
  rows:current.rows.map((row,i)=>({
   id:row.id,description:row.description,
   baselineMinor:baseline.rows[i].totalMinor,
   currentMinor:row.totalMinor,
   deltaMinor:row.totalMinor-baseline.rows[i].totalMinor,
   share:current.totalMinor===0?null:Number((BigInt(row.totalMinor)*1000n+BigInt(current.totalMinor)/2n)/BigInt(current.totalMinor))/10
  }))
 };
}
