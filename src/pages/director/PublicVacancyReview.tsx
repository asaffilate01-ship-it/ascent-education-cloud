import {useEffect,useRef,useState} from 'react';
import {Link} from 'react-router-dom';
import DashboardLayout from '@/components/layout/DashboardLayout';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {Textarea} from '@/components/ui/textarea';
import {useAuth} from '@/contexts/AuthContext';
import {db} from '@/lib/db';
import {readVacancyReview,vacancyDate,vacancyId,pakistanToday,type VacancyReview} from '@/lib/publicVacancies';
export default function PublicVacancyReview(){
 const {user}=useAuth();
 return <DashboardLayout title="Public vacancy approval" subtitle="Separate publication and withdrawal of reviewed roles"><Button asChild variant="outline" className="mb-4"><Link to="/director/employers">Back to employer partnerships</Link></Button>{!user?.id||!user.tenantId||user.role!=='centre_director'||!user.roles?.includes('centre_director')?<p role="alert">Verified centre director required.</p>:(import.meta.env.VITE_UNIPATHWAY_PUBLIC_VACANCIES_ENABLED!=='true'||import.meta.env.VITE_UNIPATHWAY_INSTITUTIONAL_AUTH_ENABLED!=='true')?<p className="rounded-xl border p-4">Public publication is not enabled in this build. Keep the reviewed migration and institutional access gates disabled until verified.</p>:<Review key={JSON.stringify([user.id,user.tenantId,user.role])} tenant={user.tenantId} actor={user.id}/>}</DashboardLayout>;
}
const blank={title:'',employer:'',city:'',summary:'',expires:'',reference:''};
function Review({tenant,actor}:{tenant:string;actor:string}){
 const [snapshot,setSnapshot]=useState<VacancyReview|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState(''),[selected,setSelected]=useState(''),[fields,setFields]=useState(blank),[confirm,setConfirm]=useState(false),[withdraw,setWithdraw]=useState('');
 const lock=useRef(false),active=useRef(false),generation=useRef(0);
 useEffect(()=>{active.current=true;return()=>{active.current=false;generation.current++;};},[]);
 async function load(){
  const token=++generation.current;setSnapshot(null);setSelected('');setFields(blank);setConfirm(false);setWithdraw('');setError('');
  try{const r=await db.rpc('get_uni_public_vacancy_review',{p_tenant:tenant});if(!active.current||token!==generation.current)return;const checked=r.error?null:readVacancyReview(r.data,{tenant,actor});if(!checked)throw Error();setSnapshot(checked);}
  catch{if(active.current&&token===generation.current)setError('Review access or receipt could not be verified. Refresh before continuing.');}
 }
 async function refresh(){if(lock.current)return;lock.current=true;setBusy(true);setNotice('');try{await load();}finally{lock.current=false;if(active.current)setBusy(false);}}
 async function publish(){
  const eligible=snapshot?.eligible.find(r=>r.id===selected);
  if(!snapshot?.enabled||!eligible||!confirm||lock.current||!vacancyDate(fields.expires)||fields.expires<pakistanToday()||(eligible.application_deadline&&fields.expires>eligible.application_deadline))return;
  lock.current=true;setBusy(true);setError('');setNotice('');
  try{const r=await db.rpc('publish_uni_public_vacancy',{p_tenant:tenant,p_opportunity:selected,p_title:fields.title.trim(),p_employer:fields.employer.trim(),p_city:fields.city.trim(),p_summary:fields.summary.trim(),p_expires:fields.expires,p_reference:fields.reference.trim()});if(!active.current)return;if(r.error||!vacancyId(r.data))throw Error();setNotice('Publication receipt recorded. Public availability is checked separately.');await load();}
  catch{if(active.current){setSnapshot(null);setConfirm(false);setError('Publication receipt could not be confirmed. Refresh the review before retrying.');}}
  finally{lock.current=false;if(active.current)setBusy(false);}
 }
 async function revoke(){
  if(!snapshot?.posts.some(p=>p.id===withdraw&&!p.withdrawn_at)||lock.current)return;
  lock.current=true;setBusy(true);setError('');setNotice('');
  try{const r=await db.rpc('withdraw_uni_public_vacancy',{p_tenant:tenant,p_post:withdraw});if(!active.current)return;if(r.error||r.data!==withdraw)throw Error();setNotice('Withdrawal receipt recorded. Recheck the public register.');await load();}
  catch{if(active.current){setSnapshot(null);setWithdraw('');setError('Withdrawal receipt could not be confirmed. Refresh before retrying.');}}
  finally{lock.current=false;if(active.current)setBusy(false);}
 }
 const valid=fields.title.trim().length>=5&&fields.employer.trim().length>=2&&fields.city.trim().length>=2&&fields.summary.trim().length>=25&&fields.reference.trim().length>=8&&vacancyDate(fields.expires);
 return <div className="space-y-4">
 <section className="rounded-xl border bg-card p-4 sm:p-5 space-y-3"><h2 className="font-semibold">Review publication permissions</h2><p className="text-sm text-muted-foreground">An approved student opportunity is not permission to publish externally. Enter only independently reviewed public text, with documented employer permission. Do not include applicant, student, personal contact, financial account or private review information.</p><Button disabled={busy} variant="outline" onClick={()=>void refresh()}>{busy?'Checking…':'Refresh publication review'}</Button>
 {error&&<p role="alert" className="text-sm text-destructive">{error}</p>}{notice&&<p role="status" className="text-sm">{notice}</p>}</section>
 {snapshot&&!snapshot.enabled&&<p role="status" className="rounded-lg border p-4">Centre publication is disabled. Existing posts can still be withdrawn.</p>}
 {snapshot?.enabled&&<section className="rounded-xl border bg-card p-4 sm:p-5 space-y-3"><h2 className="font-semibold">Approve a public projection</h2><label className="block text-sm font-medium">Eligible existing opportunity<select className="mt-1 min-h-11 w-full rounded-lg border bg-background px-3" value={selected} disabled={busy} onChange={e=>{setSelected(e.target.value);setFields(blank);setConfirm(false);}}><option value="">Choose a reviewed opportunity</option>{snapshot.eligible.slice(0,50).map(r=><option key={r.id} value={r.id}>{r.title} · {r.kind}{r.application_deadline?' · '+r.application_deadline:''}</option>)}</select></label>
 {snapshot.eligible.length>50&&<p className="text-xs text-muted-foreground">Showing first 50 eligible opportunities. Ask the administrator to review remaining records separately.</p>}
 {selected&&<><div className="grid gap-3 sm:grid-cols-2">{([['title','Public job title',160],['employer','Approved employer display name',160],['city','Public location',100],['reference','Private approval reference',200]] as const).map(([key,label,max])=><label key={key} className="block text-sm font-medium">{label}<Input value={fields[key]} maxLength={max} disabled={busy} className="mt-1 min-h-11" onChange={e=>{setFields(v=>({...v,[key]:e.target.value}));setConfirm(false);}}/></label>)}</div><label className="block text-sm font-medium">Public role summary<Textarea className="mt-1 min-h-24" value={fields.summary} maxLength={1500} disabled={busy} onChange={e=>{setFields(v=>({...v,summary:e.target.value}));setConfirm(false);}}/></label><label className="block text-sm font-medium">Public listing expiry (PKT)<Input type="date" min={pakistanToday()} value={fields.expires} disabled={busy} className="mt-1 min-h-11" onChange={e=>{setFields(v=>({...v,expires:e.target.value}));setConfirm(false);}}/></label><p className="text-xs text-muted-foreground">Maximum 90 days and never later than the underlying application deadline. The approval reference is not public.</p><label className="flex min-h-11 items-start gap-2 text-sm"><input type="checkbox" checked={confirm} disabled={busy} onChange={e=>setConfirm(e.target.checked)}/><span>I have documented the employer's permission for public recruitment and independently reviewed every displayed field.</span></label><Button disabled={busy||!valid||!confirm} onClick={()=>void publish()}>Approve public posting</Button></>}
 </section>}
 {snapshot&&<section className="rounded-xl border bg-card p-4 sm:p-5 space-y-3"><h2 className="font-semibold">Publication history</h2><p className="text-xs text-muted-foreground">Approval history does not prove current public visibility. Withdrawals, expiry, employer verification and underlying vacancy status are checked on the public read.</p>{!snapshot.posts.length&&<p className="text-sm">No public approvals recorded.</p>}{snapshot.posts.slice(0,50).map(p=><article key={p.id} className="rounded-lg border p-3 space-y-2"><h3 className="font-medium break-words">{p.title}</h3><p className="text-xs">{p.kind} · {p.withdrawn_at?'Withdrawn':'Approval recorded'} · expiry {p.expires_on}</p>{!p.withdrawn_at&&(withdraw===p.id?<div className="flex flex-wrap gap-2"><Button variant="destructive" disabled={busy} onClick={()=>void revoke()}>Confirm withdrawal</Button><Button variant="outline" disabled={busy} onClick={()=>setWithdraw('')}>Cancel</Button></div>:<Button variant="outline" disabled={busy} onClick={()=>setWithdraw(p.id)}>Withdraw public posting</Button>)}</article>)}{snapshot.posts.length>50&&<p className="text-xs text-muted-foreground">Showing latest 50 approvals; older history requires separate review.</p>}</section>}
 </div>;
}
