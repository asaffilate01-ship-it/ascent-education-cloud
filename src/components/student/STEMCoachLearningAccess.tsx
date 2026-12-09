import STEMCoachDigestReview from '@/components/student/STEMCoachDigestReview';
import {useEffect,useState} from 'react';
import {Link} from 'react-router-dom';
import {GraduationCap,ExternalLink} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {useAuth} from '@/contexts/AuthContext';
import {supabase} from '@/integrations/supabase/client';
import {stemcoachCentreJoinUrl,stemcoachStudentEntryUrl} from '@/lib/stemcoachCentreLink';

/** The existing server RPC verifies the centre association and current enrolment.
 * Navigation is not an entitlement, SSO exchange or transfer of academic records.
 */
export default function STEMCoachLearningAccess({enrolled}:{enrolled:boolean}){
 const {user}=useAuth();
 const verified=!!user?.id&&!!user.tenantId&&user.role==='student'&&user.roles?.includes('student');
 return <AccessPanel key={JSON.stringify([user?.id,user?.tenantId,user?.role,user?.roles,enrolled])} verified={Boolean(verified)} enrolled={enrolled}/>;
}
function AccessPanel({verified,enrolled}:{verified:boolean;enrolled:boolean}){
 const [status,setStatus]=useState<'loading'|'ready'|'error'>('loading');
 const [slug,setSlug]=useState<string|null>(null);
 const [retry,setRetry]=useState(0);
 useEffect(()=>{
  let live=true;
  if(!verified||!enrolled){setSlug(null);setStatus('ready');return ()=>{live=false;};}
  setStatus('loading');setSlug(null);
  void (async()=>{
   try{
    const {data,error}=await (supabase.rpc as any)('get_my_stemcoach_centre_link');
    if(!live)return;
    if(error||!Array.isArray(data)||data.length>1||(data.length===1&&typeof data[0]?.stemcoach_slug!=='string'))throw Error();
    setSlug(data[0]?.stemcoach_slug||null);setStatus('ready');
   }catch{if(live){setSlug(null);setStatus('error');}}
  })();
  return ()=>{live=false;};
 },[verified,enrolled,retry]);
 const destination=slug?stemcoachCentreJoinUrl(slug,import.meta.env.VITE_STEMCOACH_APP_URL):null;
 const entry=slug?stemcoachStudentEntryUrl(slug,import.meta.env.VITE_STEMCOACH_APP_URL):null;
 return <section aria-labelledby="stemcoach-access-title" className="surface-card min-w-0 p-4 sm:p-6 space-y-4">
  <div><h2 id="stemcoach-access-title" className="flex items-center gap-2 text-lg font-semibold"><GraduationCap aria-hidden="true" className="size-5 shrink-0 text-primary"/> STEMCoach revision and practice</h2><p className="mt-2 text-sm text-muted-foreground">STEMCoach is a separate learning-support brand of iTech Education Ltd. Explore optional interactive questions, diagnostics and personalised revision for eligible school-level subjects. Regulated assessments remain within UniPathway's human-controlled academic system.</p></div>
  {!verified?<p role="alert" className="text-sm">A verified student role and centre assignment are required.</p>:!enrolled?<p className="text-sm">No active enrolment was found for this account. Ask admissions if you expect access.</p>:status==='loading'?<p role="status" className="text-sm text-muted-foreground">Checking your centre connection…</p>:status==='error'?<div className="rounded-lg border p-3 space-y-2"><p role="alert" className="text-sm">Your STEMCoach connection could not be verified. No access link is available.</p><Button variant="outline" onClick={()=>{setStatus('loading');setSlug(null);setRetry(v=>v+1);}}>Retry connection</Button></div>:destination?<div className="space-y-3"><p className="text-sm font-medium">Centre connection verified. Membership approval is still required.</p><Button asChild className="h-auto min-h-11 w-full whitespace-normal sm:w-auto"><a href={destination} target="_blank" rel="noopener noreferrer">Request STEMCoach access <ExternalLink aria-hidden="true" className="ml-2 size-4 shrink-0"/></a></Button>{entry&&<div className="rounded-lg border bg-muted/20 p-3"><p className="text-sm font-medium">Already have a STEMCoach account?</p><p className="mt-1 text-xs text-muted-foreground">Open the separate student workspace and check your reviewed course mappings. This is not a membership approval or a sponsored-seat activation.</p><Button asChild variant="outline" className="mt-2 min-h-11 w-full whitespace-normal sm:w-auto"><a href={entry} target="_blank" rel="noopener noreferrer">Open STEMCoach student access <ExternalLink aria-hidden="true" className="ml-2 size-4 shrink-0"/></a></Button></div>}</div>:<p className="text-sm text-muted-foreground">{slug?'A centre connection exists, but the approved STEMCoach web address is not configured or could not be validated.':'No verified STEMCoach centre connection is available for this enrolment.'} Ask your adviser about availability.</p>}
  <p className="text-xs text-muted-foreground">A separate STEMCoach account and institution approval are required. This does not grant a subscription or transfer student records.</p>
  {verified&&enrolled&&<STEMCoachDigestReview/>}
  {verified&&<div className="flex flex-wrap gap-2"><Button asChild variant="outline"><Link to="/student/learning-plan">My UniPathway practice</Link></Button><Button asChild variant="outline"><Link to="/student/support">Contact student support</Link></Button></div>}
 </section>;
}
