import {Link} from 'react-router-dom';
import {ArrowRight,BookOpen,ChartNoAxesCombined,ShieldCheck} from 'lucide-react';
import PublicNav from '@/components/PublicNav';
import PublicFooter from '@/components/PublicFooter';
import Seo from '@/components/Seo';
import PakistanTradingAcademy from '@/components/finance/PakistanTradingAcademy';
import {Button} from '@/components/ui/button';
export default function TradingAcademy(){
 return <div className="public-site min-h-dvh bg-background"><Seo canonical="/trading-academy" title="UniPathway Trading Academy | Finance and Financial Markets Courses in Pakistan" description="Explore proposed finance, investment banking, forex, energy, portfolio risk and quantitative finance programmes. Educational simulation only; register interest in Pakistan."/><PublicNav/>
 <main id="main-content" tabIndex={-1} className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-8 sm:py-12">
 <PakistanTradingAcademy standalone/>
 <Link className="inline-flex min-h-12 items-center font-semibold text-primary underline" to="/student/trading-lab">Already enrolled? Open the UniPathway × Quantminster Academy lab</Link>
 <section className="grid gap-3 md:grid-cols-3" aria-label="Learning approach">{[{icon:BookOpen,title:'Learn the concepts',text:'Structured weekly topics, finance mathematics and guided practical exercises.'},{icon:ChartNoAxesCombined,title:'Practise in a simulation',text:'Fictional market scenarios, valuation, risk review and reproducible research exercises.'},{icon:ShieldCheck,title:'Responsible finance education',text:'Tutor-reviewed evidence and ethical research; no live brokerage, investment signals or guaranteed returns.'}].map(({icon:Icon,title,text})=><article key={title} className="rounded-xl border bg-card p-5"><Icon className="size-6 text-primary" aria-hidden="true"/><h2 className="mt-3 font-semibold">{title}</h2><p className="mt-2 text-sm text-muted-foreground">{text}</p></article>)}</section>
 <section className="rounded-2xl border bg-card p-5 sm:p-7"><h2 className="text-xl font-bold">Explore your next step</h2><p className="mt-2 text-sm text-muted-foreground">Ask admissions about the programme, teaching format, entry requirements and fees. Registered learners can access their own approved learning workspace.</p><div className="mt-4 flex flex-wrap gap-2"><Button asChild><Link to="/find-a-course?area=trading">Compare fees and register interest <ArrowRight className="ml-1 size-4"/></Link></Button><Button variant="outline" asChild><Link to="/finance-academy">Accounting and ACCA preparation</Link></Button></div></section>
 </main><PublicFooter/></div>;
}
