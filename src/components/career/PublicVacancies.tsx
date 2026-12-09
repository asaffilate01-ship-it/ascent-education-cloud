import {useEffect,useRef,useState} from 'react';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {Link} from 'react-router-dom';
import {db} from '@/lib/db';
import {readPublicVacancies,type PublicVacancy,pakistanToday} from '@/lib/publicVacancies';
export default function PublicVacancies(){
 const [rows,setRows]=useState<PublicVacancy[]|null>(null),[error,setError]=useState(false),[busy,setBusy]=useState(false),[query,setQuery]=useState(''),[kind,setKind]=useState('all');
 const active=useRef(false),generation=useRef(0),lock=useRef(false);
 useEffect(()=>{active.current=true;return()=>{active.current=false;generation.current++;};},[]);
 async function refresh(){
  if(lock.current)return;lock.current=true;const token=++generation.current;setRows(null);setError(false);setBusy(true);
  try{const r=await db.rpc('get_uni_public_vacancies');if(!active.current||token!==generation.current)return;const verified=r.error?null:readPublicVacancies(r.data);if(!verified)throw Error();setRows(verified);}
  catch{if(active.current&&token===generation.current)setError(true);}
  finally{lock.current=false;if(active.current&&token===generation.current)setBusy(false);}
 }
 const visible=(rows||[]).slice(0,50).filter(r=>r.expires_on>=pakistanToday()&&(kind==='all'||r.kind===kind)&&[r.title,r.employer_label,r.city,r.summary].join(' ').toLowerCase().includes(query.trim().toLowerCase()));
 return <section className="space-y-4 rounded-2xl border bg-card p-4 sm:p-6" aria-labelledby="public-vacancies-heading">
 <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 id="public-vacancies-heading" className="text-xl font-bold sm:text-2xl">Public vacancies</h2><p className="mt-2 max-w-2xl text-sm text-muted-foreground">Only separately authorised public postings appear here. Learner-only roles and applicant details are excluded. Availability and final employer requirements must be confirmed.</p></div><Button variant="outline" disabled={busy} onClick={()=>void refresh()}>{busy?'Checking published vacancies…':rows?'Refresh public vacancies':'Find approved vacancies'}</Button></div>
 {error&&<p role="alert" className="rounded-lg border p-3 text-sm">The public vacancy register could not be verified. Use the independent job search or contact careers support.</p>}
 {rows&&<><div className="grid gap-3 sm:grid-cols-2"><label className="block text-sm font-medium">Search public roles<Input type="search" className="mt-1 min-h-11" value={query} maxLength={120} onChange={e=>setQuery(e.target.value)} placeholder="Role, employer or city"/></label><label className="block text-sm font-medium">Vacancy type<select className="mt-1 min-h-11 w-full rounded-lg border bg-background px-3" value={kind} onChange={e=>setKind(e.target.value)}><option value="all">All roles</option><option value="job">Jobs</option><option value="internship">Internships</option></select></label></div>
 <p role="status" className="text-sm text-muted-foreground">{visible.length} matching verified public records.{rows.length>50?' Showing up to the latest 50.':''}</p>
 {!visible.length&&<p className="rounded-lg border p-3 text-sm">{rows.length?'No vacancies match the selected filters.':'No approved public vacancies were returned. This does not establish availability of private student opportunities.'}</p>}
 <div className="grid gap-3 md:grid-cols-2">{visible.map(r=><article key={r.id} className="min-w-0 rounded-xl border p-4 space-y-2 [overflow-wrap:anywhere]"><p className="text-xs font-semibold uppercase text-primary">{r.kind}</p><h3 className="font-semibold">{r.title}</h3><p className="text-sm text-muted-foreground">{r.employer_label} · {r.city}</p><p className="whitespace-pre-wrap text-sm">{r.summary}</p><p className="text-xs">Public listing expires {r.expires_on} (Pakistan time).</p><Button asChild variant="outline"><Link to="/contact">Enquire about applying</Link></Button></article>)}</div></>}
 <p className="text-xs text-muted-foreground">Enquiry does not submit an application. Independent job seekers may use their separate XpertJobs account. No CV or education data is transferred from this page.</p>
 </section>;
}
