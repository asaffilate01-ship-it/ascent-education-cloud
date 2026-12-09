import {useState} from 'react';
import {Link} from 'react-router-dom';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {fundingRoutes,organisationTypes,workforceSectors,workforcePlan,workforceBrief,type WorkforceInput} from '@/lib/workforcePlanning';

const initial:WorkforceInput={organisation:'Employer',sector:workforceSectors[0],funding:fundingRoutes[4],learners:'25',weeks:'8',hours:'3',completion:'80'};
export default function WorkforcePlanner(){
 const [fields,setFields]=useState(initial),[notice,setNotice]=useState('');
 const plan=workforcePlan(fields);
 const brief=plan?workforceBrief(plan):'';
 const change=(key:keyof WorkforceInput,value:string)=>{setFields(old=>({...old,[key]:value}));setNotice('');};
 return <section className="space-y-4 rounded-2xl border bg-card p-4 sm:p-6" aria-labelledby="workforce-planner">
 <div><p className="text-xs font-semibold uppercase tracking-wide text-primary">Project feasibility</p><h2 id="workforce-planner" className="mt-1 text-xl font-bold">Build a workforce training brief</h2><p className="mt-2 text-sm text-muted-foreground">Use indicative assumptions to discuss a training project. The planner stays on this device and never submits a funding application or creates a booking.</p></div>
 <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{([{key:'organisation',label:'Organisation type',options:organisationTypes},{key:'sector',label:'Priority sector',options:workforceSectors},{key:'funding',label:'Funding route to explore',options:fundingRoutes}] as const).map(({key,label,options})=><label key={key} className="block min-w-0 text-sm font-medium">{label}<select value={fields[key]} onChange={e=>change(key,e.target.value)} className="mt-1 min-h-11 w-full rounded-lg border bg-background px-2">{options.map(v=><option key={v}>{v}</option>)}</select></label>)}
 {([{key:'learners',label:'Proposed learners',min:1,max:10000},{key:'weeks',label:'Teaching weeks',min:1,max:52},{key:'hours',label:'Hours per week',min:1,max:40},{key:'completion',label:'Completion target (%)',min:0,max:100}] as const).map(({key,label,min,max})=><label key={key} className="block text-sm font-medium">{label}<Input className="mt-1 min-h-11" type="number" min={min} max={max} step={1} value={fields[key]} onChange={e=>change(key,e.target.value)}/></label>)}</div>
 {plan?<><div className="grid gap-3 sm:grid-cols-3">{[['Contact hours per learner',plan.contactHoursPerLearner],['Planned learner-hours',plan.plannedLearnerHours],['Target completions',plan.targetCompletions]].map(([label,value])=><article key={label} className="rounded-xl border p-3"><p className="text-xs text-muted-foreground">{label}</p><p className="mt-2 text-xl font-bold tabular-nums">{Number(value).toLocaleString('en-PK')}</p></article>)}</div><p className="text-xs text-muted-foreground">These are planning targets, not delivered hours or verified outcomes. Feasibility depends on actual staff, room capacity and learner access.</p>
 <label className="block text-sm font-medium">Review your draft brief<textarea rows={7} readOnly value={brief} className="mt-1 w-full resize-y rounded-lg border bg-background p-3 text-sm"/></label>
 <div className="flex flex-wrap gap-2"><Button variant="outline" onClick={async()=>{try{await navigator.clipboard.writeText(brief);setNotice('Draft copied. Paste it into an enquiry after reviewing.');}catch{setNotice('Copy is unavailable. Select the draft text manually.');}}}>Copy draft brief</Button><Button asChild><Link to="/contact#contact-form">Contact institutional partnerships</Link></Button></div></>:<p role="alert" className="text-sm">Enter whole numbers: 1–10,000 learners, 1–52 weeks, 1–40 hours per week and a completion target of 0–100%.</p>}
 {notice&&<p role="status" className="text-sm">{notice}</p>}
 <Button variant="ghost" onClick={()=>{setFields(initial);setNotice('');}}>Reset assumptions</Button>
 </section>;
}
