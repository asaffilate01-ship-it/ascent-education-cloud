import PracticeRound from '@/components/labs/PracticeRound';
import PaperLesson from '@/components/PaperLesson';
import PaperFloor from '@/components/labs/interactive/PaperFloor';
import {useEffect,useRef,useState} from 'react';
import DashboardLayout from '@/components/layout/DashboardLayout';
import FinanceLearningLab from '@/components/finance/FinanceLearningLab';
import {Button} from '@/components/ui/button';
import {useAuth} from '@/contexts/AuthContext';
import {supabase} from '@/integrations/supabase/client';
import {EDUCATION_VERSION,matchesEducationCatalog} from '../../../supabase/functions/_shared/education-contract';
export default function StudentTradingLab(){
 const {user}=useAuth();
 if(!user?.id||!user.tenantId||user.role!=='student'||!user.roles?.includes('student'))return <DashboardLayout title="Financial trading lab"><p role="alert">Verified student access is required.</p></DashboardLayout>;
 return <StudentLab key={JSON.stringify([user.id,user.tenantId,user.roles])}/>;
}
function StudentLab(){
 const [status,setStatus]=useState<'idle'|'checking'|'verified'|'unavailable'>('idle');
 const active=useRef(true);
 useEffect(()=>{active.current=true;return()=>{active.current=false;};},[]);
 async function check(){
  setStatus('checking');
  try{
   const {data,error}=await supabase.functions.invoke('unipathway-zakstrader-education',{body:{version:EDUCATION_VERSION}});
   if(active.current)setStatus(!error&&matchesEducationCatalog(data)?'verified':'unavailable');
  }catch{if(active.current)setStatus('unavailable');}
 }
 return <DashboardLayout title="Financial trading lab" subtitle="Financial-market exercises · education only">
 <PracticeRound topic="trading"/>
  <section className="mb-4 rounded-xl border bg-card p-4 sm:p-5"><h2 className="text-lg font-semibold">UniPathway Trading Academy · curriculum connection</h2><p className="mt-2 text-sm text-muted-foreground">The local simulator works independently. An authorised centre may verify the versioned synthetic catalogue through the server; no student data or account credentials are sent to the curriculum provider. This does not establish a live trading or paper-broker connection.</p><Button variant="outline" className="mt-3 min-h-11" disabled={status==='checking'} onClick={()=>void check()}>{status==='checking'?'Checking education catalogue…':'Verify academy education catalogue'}</Button>{status!=='idle'&&<p role="status" className="mt-2 text-sm">{status==='verified'?'Synthetic catalogue verified for this session. No broker is connected.':status==='unavailable'?'The bridge is not verified or available. Local practice remains available.':'Checking authorised connection…'}</p>}</section>
  {status==='verified'&&<a className="inline-flex min-h-11 items-center underline" href="https://quantminster.com/academy/learning?source=unipathway" target="_blank" rel="noopener noreferrer">Open Quantminster learning · separate login and approved enrolment required</a>}
  <PaperLesson/>
  <PaperFloor/>
  <FinanceLearningLab multi/>
 </DashboardLayout>;
}
