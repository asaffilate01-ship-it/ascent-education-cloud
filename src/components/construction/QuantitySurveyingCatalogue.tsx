import {useState} from 'react';
import {Link} from 'react-router-dom';
import {ArrowRight,Calculator,Clock,HardHat,Search} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import LaunchPhaseBadge from '@/components/launch/LaunchPhaseBadge';
import {QS_ACADEMY_NAME,QS_COURSES,filterQSCourses,qsInterest,practiceBOQ} from '@/lib/quantitySurveying';
const groups=[...new Set(QS_COURSES.map(c=>c.group))];
const money=(minor:number)=>'PKR '+(minor/100).toLocaleString('en-PK',{minimumFractionDigits:2,maximumFractionDigits:2});
export default function QuantitySurveyingCatalogue({standalone=false}:{standalone?:boolean}){
 const Title=standalone?'h1':'h2',CourseTitle=standalone?'h2':'h3';
 const [query,setQuery]=useState(''),[group,setGroup]=useState('all'),[mode,setMode]=useState('undecided');
 const rows=filterQSCourses(query,group);
 return <section id="qs-programmes" aria-labelledby="qs-title" className="min-w-0 scroll-mt-28 space-y-5 [overflow-wrap:anywhere]">
 <header className="rounded-3xl border bg-primary/5 p-5 sm:p-8">
 <div className="flex flex-wrap items-center gap-3"><HardHat className="size-6 text-primary" aria-hidden="true"/><LaunchPhaseBadge phase={2}/></div>
 <p className="mt-3 text-xs font-bold uppercase tracking-wide text-primary">Pakistan · Construction cost and commercial skills</p>
 <Title id="qs-title" className="mt-2 text-2xl font-extrabold sm:text-4xl">{QS_ACADEMY_NAME}</Title>
 <p className="mt-3 max-w-3xl text-sm leading-relaxed text-muted-foreground">Develop practical skills for assistant quantity surveyors, estimators, contractor commercial teams and construction professionals. Explore training pathways for online learning across Pakistan and centre-based study in Jhelum, subject to confirmed teaching availability.</p>
 <div className="mt-5 grid gap-2 sm:grid-cols-3">{[[QS_COURSES.length,'Course outlines'],['4–12','Indicative teaching weeks'],[groups.length,'Study pathways']].map(([value,label])=><article key={label} className="rounded-xl border bg-card p-4"><p className="text-xl font-bold tabular-nums">{value}</p><p className="text-xs text-muted-foreground">{label}</p></article>)}</div>
 <p className="mt-4 text-sm font-medium">Independent professional-learning outlines. Register interest only; fees, tutor allocation, start dates and delivery are not yet confirmed.</p>
 </header>
 <div className="grid gap-3 rounded-xl border bg-card p-4 md:grid-cols-3">
 <label className="block text-sm font-semibold"><Search className="mr-1 inline size-4" aria-hidden="true"/>Search quantity surveying courses<Input className="mt-2 min-h-11" type="search" maxLength={120} value={query} onChange={e=>setQuery(e.target.value)} placeholder="BOQ, estimating, retrofit or NEC4"/></label>
 <label className="block text-sm font-semibold">Construction pathway<select aria-label="Construction pathway" value={group} onChange={e=>setGroup(e.target.value)} className="mt-2 min-h-11 w-full rounded-lg border bg-background px-3"><option value="all">All pathways</option>{groups.map(g=><option key={g}>{g}</option>)}</select></label>
 <label className="block text-sm font-semibold">QS delivery preference<select aria-label="QS delivery preference" value={mode} onChange={e=>setMode(e.target.value)} className="mt-2 min-h-11 w-full rounded-lg border bg-background px-3"><option value="undecided">Discuss options</option><option value="online">Online across Pakistan</option><option value="centre">In centre in Jhelum</option><option value="blended">Blended, if available</option></select></label></div>
 <p role="status" className="text-sm text-muted-foreground">{rows.length} of {QS_COURSES.length} quantity surveying course outlines</p>
 <div className="grid items-start gap-3 md:grid-cols-2 xl:grid-cols-3">{rows.map(c=><article key={c.id} className="min-w-0 rounded-xl border bg-card p-4 sm:p-5 space-y-3"><p className="text-xs font-semibold uppercase tracking-wide text-primary">{c.group}</p><CourseTitle className="text-lg font-bold">{c.title}</CourseTitle><p className="text-sm text-muted-foreground"><Clock className="mr-1 inline size-4" aria-hidden="true"/>{c.weeks} indicative weeks · independent skills training</p><details className="rounded-lg border p-3"><summary className="min-h-11 cursor-pointer font-semibold text-sm">View learning outline</summary><ol className="list-decimal space-y-2 pl-5 text-sm">{c.topics.map(topic=><li key={topic}>{topic}</li>)}</ol></details><Button asChild variant="outline" className="min-h-11 w-full whitespace-normal"><Link to={qsInterest(c.id,mode)} aria-label={'Register interest in '+c.title}>Register interest <ArrowRight aria-hidden="true" className="ml-1 size-4"/></Link></Button></article>)}</div>
 {!rows.length&&<div className="rounded-xl border p-4"><p>No matching course outlines.</p><Button variant="outline" className="mt-2" onClick={()=>{setQuery('');setGroup('all')}}>Clear QS filters</Button></div>}
 <section className="rounded-xl border p-4 sm:p-5"><h2 className="font-semibold">Professional qualifications and membership</h2><p className="mt-2 text-sm text-muted-foreground">These are independent skills courses, not regulated diplomas, NVQs, approved CPD or chartered membership. Any future regulated award must have written qualification and centre approval for Pakistan. UK contract examples and measurement standards are taught as contextual awareness; confirm the applicable local contract, law and measurement rules for real projects. Professional membership has separate eligibility and assessment requirements.</p><Button asChild variant="outline" className="mt-3"><Link to="/contact">Discuss progression and approval requirements</Link></Button></section>
 </section>;
}
export function QSPracticeCalculator(){
 const [quantity,setQuantity]=useState('25'),[rate,setRate]=useState('850'),[waste,setWaste]=useState('5');
 const result=practiceBOQ(quantity,rate,waste);
 return <section className="rounded-2xl border bg-card p-4 sm:p-6 space-y-4" aria-labelledby="qs-calculator">
 <div><Calculator className="size-5 text-primary" aria-hidden="true"/><h2 id="qs-calculator" className="mt-2 text-xl font-bold">Practise a quantity and rate calculation</h2><p className="mt-2 text-sm text-muted-foreground">Use fictional quantities, unit rates and material allowance. This works locally without submitting project details. It is not a tender estimate or certified valuation.</p></div>
 <div className="grid gap-3 sm:grid-cols-3">{([{label:'Quantity (consistent unit)',value:quantity,change:setQuantity,step:'0.001',max:999999.999},{label:'Rate per unit (PKR)',value:rate,change:setRate,step:'0.01',max:9999999.99},{label:'Material allowance (%)',value:waste,change:setWaste,step:'0.1',max:100}] as const).map(field=><label key={field.label} className="block text-sm font-medium">{field.label}<Input type="number" className="mt-1 min-h-11" min="0" max={field.max} step={field.step} value={field.value} onChange={e=>field.change(e.target.value)}/></label>)}</div>
 {result?<><div className="grid gap-2 sm:grid-cols-3" aria-live="polite">{[['Base extended cost',result.baseMinor],['Illustrative allowance',result.allowanceMinor],['Illustrative total',result.totalMinor]].map(([label,minor])=><article key={label} className="min-w-0 rounded-xl border p-3"><p className="text-xs text-muted-foreground">{label}</p><p className="mt-2 font-bold tabular-nums break-words">{money(Number(minor))}</p></article>)}</div><p className="text-xs text-muted-foreground">No VAT/tax, preliminaries, margin, risk or contract deductions included. Rates are fictional and not a Pakistan market quotation.</p></>:<p role="alert" className="text-sm">Enter a positive quantity, a non-negative rate and 0–100% allowance using the indicated decimal precision.</p>}
 <Button variant="outline" onClick={()=>{setQuantity('25');setRate('850');setWaste('5')}}>Reset practice example</Button>
 </section>;
}
