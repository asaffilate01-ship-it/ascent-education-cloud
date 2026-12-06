import {useMemo,useState} from 'react';
import {Button} from '@/components/ui/button';
import {confirmedFeedback,feedbackReport,type FeedbackEvidence} from '@/lib/ieltsPersonalLearning';
import type {IeltsTrack} from '@/lib/ieltsCurriculum';
export default function IELTSFeedbackHistory({track,target,rows}:{track:IeltsTrack;target:number;rows:readonly FeedbackEvidence[]}){
 const feedback=useMemo(()=>confirmedFeedback(rows,track),[rows,track]),[error,setError]=useState('');
 function download(){
  let url='';
  try{
   setError('');url=URL.createObjectURL(new Blob([feedbackReport(rows,track,target,new Date().toISOString())],{type:'text/plain;charset=utf-8'}));
   const link=document.createElement('a');link.href=url;link.download='unipathway-ielts-feedback-'+track+'.txt';document.body.appendChild(link);link.click();link.remove();
  }catch{setError('The report could not be downloaded. You can read the confirmed feedback below.');}
  finally{if(url)window.setTimeout(()=>URL.revokeObjectURL(url),1000);}
 }
 return <section className="surface-card p-4 sm:p-5 space-y-3" aria-labelledby="ielts-feedback-heading">
  <div className="flex flex-wrap justify-between gap-3"><div><h3 id="ielts-feedback-heading" className="text-lg font-semibold">My tutor feedback history</h3><p className="text-sm text-muted-foreground">Confirmed text-practice feedback from your loaded recent submissions. Speaking audio reviews remain in Speaking Practice.</p></div><Button type="button" variant="outline" disabled={!feedback.length} onClick={download}>Download feedback report</Button></div>
  {!feedback.length?<p className="rounded-lg border p-3 text-sm">No confirmed tutor feedback in this snapshot yet.</p>:<div className="space-y-2">{feedback.slice(0,5).map(row=><article className="rounded-lg border p-3 space-y-2" key={row.id}><p className="text-xs font-medium capitalize">Week {row.unit_week} · {row.skill}</p><p className="whitespace-pre-wrap break-words text-sm">{row.teacher_feedback}</p>{row.skill==='writing'&&typeof row.teacher_band==='number'&&row.teacher_band>=0&&row.teacher_band<=9&&Number.isInteger(row.teacher_band*2)&&<p className="text-xs">Tutor-estimated Writing practice band: {row.teacher_band.toFixed(1)} (not official).</p>}</article>)}</div>}
  {feedback.length>5&&<p className="text-xs text-muted-foreground">Showing five recent reviews; download includes all confirmed reviews in the loaded snapshot.</p>}{error&&<p role="alert">{error}</p>}
  <p className="text-xs text-muted-foreground">Private report; excludes raw submissions, recordings and other learners. It is not a certificate, official IELTS result or attendance record.</p>
 </section>;
}
