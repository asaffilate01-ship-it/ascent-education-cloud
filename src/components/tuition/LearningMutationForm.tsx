import {useContext,useEffect,useRef,useState,type ReactNode} from 'react';
import {Button} from '@/components/ui/button';
import {LearningWriteContext} from '@/contexts/LearningWriteContext';
import {freezeLearningSave,LearningInputIssue,LearningSaveIssue,readLearningSave,sendLearningSave,type LearningSaveReceipt,type LearningSaveRequest} from '@/lib/learning/learningSave';

type Props={children:ReactNode;prepare:(form:FormData)=>LearningSaveRequest|Promise<LearningSaveRequest>;
 onSaved:(receipt:LearningSaveReceipt)=>void;label?:string};

export default function LearningMutationForm({children,prepare,onSaved,label='Save'}:Props){
 const lease=useContext(LearningWriteContext);
 const [busy,setBusy]=useState(false),[uncertain,setUncertain]=useState(false),[error,setError]=useState('');
 const request=useRef<LearningSaveRequest|null>(null),sent=useRef(false),held=useRef(false),lock=useRef(false),mounted=useRef(true);
 const releaseRef=useRef(lease?.release);releaseRef.current=lease?.release;
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;if(held.current){held.current=false;releaseRef.current?.();}};},[]);
 useEffect(()=>{
  if(!busy&&!uncertain)return;
  const warn=(event:BeforeUnloadEvent)=>{event.preventDefault();event.returnValue='';};
  window.addEventListener('beforeunload',warn);return()=>window.removeEventListener('beforeunload',warn);
 },[busy,uncertain]);
 const current=()=>mounted.current&&!!lease?.current();
 const release=()=>{if(held.current){held.current=false;lease?.release();}};
 const externalLock=!!lease?.writing&&!held.current;
 const finish=(receipt:LearningSaveReceipt)=>{
  if(!current()||!lease)return;
  request.current=null;sent.current=false;setUncertain(false);setError('');
  lease.confirmed(receipt);release();onSaved(receipt);
 };
 const run=async(checkOnly:boolean,data?:FormData)=>{
  if(lock.current||!lease||!current())return;
  if(!held.current){if(checkOnly||!lease.acquire())return;held.current=true;}
  lock.current=true;setBusy(true);setError('');
  try{
   if(!request.current){
    if(!data)throw new LearningInputIssue('Check your entries before saving.');
    request.current=freezeLearningSave(await prepare(data));
   }
   if(!current())return;
   if(checkOnly){
    const receipt=await readLearningSave(request.current,current);
    if(receipt)finish(receipt);
    else setError('No matching receipt is visible yet. Your original request is retained. Check again or retry the same request.');
   }else{
    const receipt=await sendLearningSave(request.current,current,()=>{sent.current=true;});
    finish(receipt);
   }
  }catch(cause){
   if(current()){
    if(sent.current){
     setUncertain(true);
     setError(cause instanceof LearningSaveIssue?cause.message:'The save could not be confirmed. Your original entries and request are retained.');
    }else{
     request.current=null;setUncertain(false);release();
     setError(cause instanceof LearningInputIssue||cause instanceof LearningSaveIssue?cause.message:'The learning record could not be checked before saving. No new request was sent. Check your entries and try again.');
    }
   }
  }finally{lock.current=false;if(mounted.current)setBusy(false);}
 };
 return <form className="mt-4 min-w-0 space-y-3" aria-busy={busy} onSubmit={event=>{
  event.preventDefault();const data=request.current?undefined:new FormData(event.currentTarget);void run(false,data);
 }}>
 <fieldset disabled={busy||uncertain||externalLock} className="min-w-0 space-y-3">{children}</fieldset>
 {uncertain?<section aria-label="Unconfirmed learning save" className="space-y-3 rounded-xl border border-primary/30 bg-primary/5 p-3 sm:p-4 [overflow-wrap:anywhere]">
  <h4 className="text-base font-semibold">Check this save before continuing</h4>
  <p className="text-sm">Your original entries are held in this open workspace. Check for a saved record or retry the same request. Other practice changes are paused until its receipt is confirmed.</p>
  {request.current?.filters.id&&<p className="text-xs">Record reference: <span className="break-all font-mono">{request.current.filters.id}</span></p>}
  {error&&<p role="alert" className="text-sm">{error}</p>}
  <div className="flex flex-wrap gap-2"><Button type="button" variant="outline" disabled={busy||externalLock} onClick={()=>{void run(true);}}>Check recorded status</Button><Button type="submit" disabled={busy||externalLock}>Retry same request</Button></div>
  {busy&&<p role="status" className="text-sm">Checking the original learning request…</p>}
 </section>:<><Button type="submit" disabled={busy||externalLock}>{busy?'Saving…':label}</Button>{error&&<p role="alert" className="text-sm text-destructive">{error}</p>}</>}
 </form>;
}
