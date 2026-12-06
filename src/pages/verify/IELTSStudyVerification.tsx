import {useEffect,useRef,useState} from 'react';
import {Link} from 'react-router-dom';
import Seo from '@/components/Seo';
import {Input} from '@/components/ui/input';
import {Button} from '@/components/ui/button';
import {db} from '@/lib/db';
import {normaliseStudyCode,readStudyVerification,studyHours,type StudyVerification} from '@/lib/ieltsStudyCredential';
const labels={valid:'Study-time record verified',not_found:'No matching shared record',expired:'Verification expired',revoked:'Statement revoked',review_required:'Evidence needs review'};
export default function IELTSStudyVerification(){
 const [code,setCode]=useState(''),[result,setResult]=useState<StudyVerification|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const lock=useRef(false),active=useRef(true);
 useEffect(()=>{active.current=true;return()=>{active.current=false;};},[]);
 async function check(e:React.FormEvent){e.preventDefault();if(lock.current)return;setResult(null);setError('');const value=normaliseStudyCode(code);if(!value){setError('Enter the exact 64-character verification code.');return;}
  lock.current=true;setBusy(true);
  try{const q=await db.rpc('verify_ielts_study_time',{p_code:value});if(q.error)throw Error();const r=readStudyVerification(q.data);if(active.current){setResult(r);setCode('');}}
  catch{if(active.current)setError('Verification unavailable. No validity decision has been made.');}
  finally{lock.current=false;if(active.current)setBusy(false);}
 }
 return <div className="min-h-dvh bg-background"><Seo title="Verify study time — UniPathway" description="Check a voluntarily shared study-time verification code." canonical="/verify/ielts-study-time" noindex/>
  <header className="border-b bg-card"><div className="mx-auto max-w-4xl px-4 py-3 flex flex-wrap gap-3 justify-between items-center"><Link to="/" className="font-semibold inline-flex min-h-11 items-center">UniPathway home</Link><Link to="/verify" className="text-sm min-h-11 inline-flex items-center underline">Other certificate checks</Link></div></header>
  <main className="mx-auto max-w-2xl px-4 py-8 sm:py-14 space-y-5"><h1 className="text-2xl sm:text-3xl font-bold">Verify a study-time statement</h1><p className="text-sm leading-relaxed text-muted-foreground">Check a code voluntarily supplied by its holder. This checks the approved study-time amount and current record status, not a person’s identity, official IELTS result, or accreditation.</p>
   <form className="rounded-xl border bg-card p-4 sm:p-6 space-y-3" onSubmit={check} aria-busy={busy}><label htmlFor="study-code" className="block text-sm font-semibold">Verification code</label><Input id="study-code" value={code} maxLength={64} autoComplete="off" autoCapitalize="none" spellCheck={false} disabled={busy} onChange={e=>{setCode(e.target.value);setResult(null);setError('');}} className="min-h-11 font-mono" placeholder="Paste the 64-character code"/><p className="text-xs text-muted-foreground">Do not enter names, identification documents or passwords. The code is submitted in the request body, not in the page URL.</p><Button type="submit" disabled={busy||!code.trim()}>{busy?'Checking…':'Check statement'}</Button></form>
   {error&&<p role="alert" className="rounded-lg border p-3 text-sm">{error}</p>}{result&&<section role="status" className="rounded-xl border p-4 sm:p-6 space-y-2"><h2 className="text-lg font-semibold">{labels[result.status]}</h2>{result.status==='valid'&&<p className="text-2xl font-semibold tabular-nums">{studyHours(result.verified_minutes!)}</p>}<p className="text-sm text-muted-foreground">Checked on {result.checked_on} UTC. This response contains no holder name or academic record.</p>{result.status==='not_found'&&<p className="text-sm">The code may be incorrect, sharing may have stopped, or the service may be disabled.</p>}</section>}
   <p className="text-sm text-muted-foreground">For independent qualification or identity verification, contact the issuing organisation directly.</p>
  </main></div>;
}
