import {useState} from 'react';
import {Button} from '@/components/ui/button';
import {downloadText} from '@/lib/downloadText';
import {classroomDeliveryGuideFor} from '@/lib/learning/classroomDeliveryGuides';
export default function ClassroomDeliveryGuide({lessonId,disabled=false}:{lessonId:string;disabled?:boolean}){
 const guide=classroomDeliveryGuideFor(lessonId),[status,setStatus]=useState('');
 if(!guide)return null;
 const parts=[['Before the session',guide.before],['During teaching',guide.during],['Follow-up activity',guide.after],['Tutor-only review and feedback',guide.review]];
 return <details className="min-w-0 space-y-3 rounded-lg border bg-card p-3 sm:p-4">
  <summary className="min-h-11 cursor-pointer text-sm font-semibold">Tutor delivery guide · prepare, teach, follow up</summary>
  <h4 className="font-semibold">{guide.title}</h4>
  <p className="text-xs text-muted-foreground">Original staff-only review draft; may contain listening scripts and answers. Confirm the actual module and academic review before use. No class, learner record, message or publication is created.</p>
  <ol className="grid gap-3 sm:grid-cols-2">{parts.map(([label,text])=><li key={label} className="min-w-0 rounded-lg border bg-background p-3 [overflow-wrap:anywhere]"><h5 className="font-semibold text-sm">{label}</h5><p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed">{text}</p></li>)}</ol>
  <Button type="button" variant="outline" disabled={disabled} className="min-h-11 w-full sm:w-auto" onClick={()=>{try{downloadText('unipathway-'+lessonId+'-tutor-delivery-draft.txt',['UNIPATHWAY — TUTOR-ONLY DELIVERY REVIEW DRAFT',guide.title,'Do not distribute this guide as a learner handout. Review academic suitability and rights first.',...parts.map(([label,text])=>label+'\n'+text)].join('\n\n'));setStatus('Tutor delivery draft download requested.');}catch{setStatus('Download unavailable. Copy the tutor guide text if needed.');}}}>Download tutor-only delivery draft</Button>
  <p role="status" className="text-xs text-muted-foreground">{status}</p>
 </details>;
}
