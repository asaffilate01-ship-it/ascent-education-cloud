import {useState} from 'react';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {freshQSScenario,qsScenarioItems,qsWorkbook,qsPracticeSummary,qsScenarioComparison,formatQSMoney,type QSItemId,type QSLine} from '@/lib/qsPracticeWorkbook';
import {practiceBOQ} from '@/lib/quantitySurveying';

export default function QSPracticeWorkbook(){
 const [draft,setDraft]=useState(freshQSScenario),[notice,setNotice]=useState('');
 const result=qsWorkbook(draft),comparison=qsScenarioComparison(draft);
 const change=(id:QSItemId,field:Exclude<keyof QSLine,'id'>,value:string)=>{
  setDraft(old=>({...old,lines:old.lines.map(line=>line.id===id?{...line,[field]:value}:line)}));
  setNotice('');
 };
 async function copy(){
  const summary=qsPracticeSummary(draft);
  if(!summary)return;
  try{await navigator.clipboard.writeText(summary);setNotice('Fictional practice summary copied. No assignment or project record was submitted.');}
  catch{setNotice('Clipboard unavailable. Use the reviewable summary below to copy the text manually.');}
 }
 return <section className="min-w-0 rounded-2xl border bg-card p-4 sm:p-6 space-y-4" aria-labelledby="qs-workbook-heading">
 <header><p className="text-xs font-semibold uppercase tracking-wide text-primary">Construction skills · practice studio</p><h2 id="qs-workbook-heading" className="mt-1 text-xl font-bold">Multi-line BOQ and cost plan</h2><p className="mt-2 text-sm text-muted-foreground">Work through five fictional measured items. Edit quantities, unit rates and illustrative material allowances, then compare the cost plan with a fictional PKR budget. No live project, supplier or learner data is requested.</p></header>
 <div className="space-y-3">{qsScenarioItems.map((item,i)=>{
  const row=draft.lines.find(l=>l.id===item.id)!;
  const lineTotal=practiceBOQ(row.quantity,row.rate,row.allowance);
  return <article key={item.id} className="min-w-0 rounded-xl border p-3 sm:p-4">
   <div className="flex flex-wrap items-start justify-between gap-2"><h3 className="font-semibold">{i+1}. {item.description}</h3><span className="text-sm text-muted-foreground">Unit: {item.unit}</span></div>
   <div className="mt-3 grid gap-3 sm:grid-cols-3">
    {([{field:'quantity',label:'Quantity',step:'0.001',max:999999.999},{field:'rate',label:'Rate per unit (PKR)',step:'0.01',max:9999999.99},{field:'allowance',label:'Material allowance (%)',step:'0.1',max:100}] as const).map(f=><label key={f.field} className="min-w-0 block text-sm font-medium">{f.label}<Input className="mt-1 min-h-11" type="number" min="0" step={f.step} max={f.max} aria-label={item.description+' '+f.label} value={row[f.field]} onChange={e=>change(item.id,f.field,e.target.value)}/></label>)}
   </div>
   <p className="mt-3 text-sm" aria-live="polite">{lineTotal?<><span className="text-muted-foreground">Illustrative line total: </span><strong className="tabular-nums break-words">{formatQSMoney(lineTotal.totalMinor)}</strong></>:<span className="text-destructive">Check the quantity, rate and allowance precision.</span>}</p>
  </article>;
 })}</div>
 <label className="block max-w-sm text-sm font-medium">Fictional cost budget (PKR)<Input type="number" className="mt-1 min-h-11" min="0" max="999999999.99" step="0.01" value={draft.budget} onChange={e=>{setDraft(old=>({...old,budget:e.target.value}));setNotice('');}}/></label>
 {result?<><div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4" aria-live="polite">{[['Base extended cost',result.baseMinor],['Material allowance',result.allowanceMinor],['Illustrative cost plan',result.totalMinor],['Budget less estimate',result.varianceMinor]].map(([label,value])=><div className="min-w-0 rounded-xl border p-3" key={label}><p className="text-xs text-muted-foreground">{label}</p><p className="mt-2 text-base font-bold tabular-nums [overflow-wrap:anywhere]">{formatQSMoney(Number(value))}</p></div>)}</div>
 <p className="text-sm font-medium">{result.varianceMinor<0?'The fictional estimate exceeds the budget. Review scope, measurement and rate assumptions; do not hide an overrun.':result.varianceMinor===0?'The fictional estimate matches the budget exactly. Review omitted cost categories.':'The fictional estimate is below the budget before omitted cost categories.'}</p>
 {comparison&&<section aria-label="Estimate comparison" className="space-y-3 rounded-xl border bg-muted/20 p-3 sm:p-4">
 <div className="flex flex-wrap items-start justify-between gap-2"><div><h3 className="font-semibold">Compare your estimate with the teaching example</h3><p className="mt-1 text-xs text-muted-foreground">Compare measured cost changes and identify the largest contributors to your current estimate. The budget itself does not change these costs.</p></div><div className="min-w-0 rounded-lg border bg-background p-3"><p className="text-xs text-muted-foreground">Change from example</p><p className="font-semibold tabular-nums [overflow-wrap:anywhere]">{comparison.deltaMinor===0?'No cost change':(comparison.deltaMinor>0?'+':'')+formatQSMoney(comparison.deltaMinor)}</p></div></div>
 <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">{comparison.rows.map(row=><article key={row.id} className="min-w-0 space-y-2 rounded-lg border bg-background p-3"><h4 className="text-sm font-medium">{row.description}</h4><p className="text-xs text-muted-foreground">Change from example: <strong className="text-foreground [overflow-wrap:anywhere]">{row.deltaMinor===0?'Unchanged':(row.deltaMinor>0?'+':'')+formatQSMoney(row.deltaMinor)}</strong></p><p className="text-xs font-medium">{row.share===null?'Share unavailable — zero estimate':row.share.toFixed(1)+'% of current estimate'}</p>{row.share!==null&&<div aria-hidden="true" className="h-2 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary" style={{width:row.share+'%'}}/></div>}</article>)}</div>
 <p className="text-xs text-muted-foreground">Shares are rounded to one decimal place and may not add up to exactly 100%. Cost increases are not necessarily errors; review the underlying assumptions.</p>
 </section>}
 <details className="rounded-lg border p-3"><summary className="min-h-11 cursor-pointer text-sm font-semibold">Review practice summary</summary><textarea rows={8} readOnly aria-label="Fictional QS practice summary" className="w-full rounded-lg border bg-background p-3 text-sm" value={qsPracticeSummary(draft)||''}/></details></>:<p role="alert" className="text-sm">Totals unavailable. Correct all five line items and the fictional budget. Only bounded decimal inputs are accepted.</p>}
 <p className="text-xs text-muted-foreground">No taxes, preliminaries, margin, risk or contract deductions included. These example rates are not market quotations. The exercise stays in memory and is not submitted for marking, stored as a real project or connected to construction software.</p>
 <div className="flex flex-wrap gap-2"><Button variant="outline" onClick={()=>{setDraft(freshQSScenario());setNotice('');}}>Reset fictional workbook</Button><Button disabled={!result} onClick={()=>void copy()}>Copy practice summary</Button></div>
 {notice&&<p role="status" className="text-sm">{notice}</p>}
 </section>;
}
