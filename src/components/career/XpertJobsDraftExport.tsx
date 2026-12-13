import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { CV_FIELDS, makeCareerDraft, type CareerFields } from '@/lib/portableCareerDraft';
import { FileText, Download } from 'lucide-react';

const fields=[['role','Target role'],['summary','Professional summary'],['skills','Relevant skills'],['evidence','Experience and projects'],['education','Education and training']] as const;
const blank:CareerFields={role:'',summary:'',skills:'',evidence:'',education:''};
export default function XpertJobsDraftExport(){
 const [draft,setDraft]=useState<CareerFields>(blank);
 const [reviewed,setReviewed]=useState(false);
 const [notice,setNotice]=useState('');
 function update(key:keyof CareerFields,value:string){setDraft(d=>({...d,[key]:value}));setReviewed(false);setNotice('');}
 function download(){
  if(!reviewed)return;
  const file=makeCareerDraft('unipathway',draft);
  if(!file){setNotice('Enter a target role and remove contact details or excessive text.');return;}
  const url=URL.createObjectURL(new Blob([JSON.stringify(file,null,2)],{type:'application/json'}));
  const anchor=document.createElement('a');anchor.href=url;anchor.download='unipathway-xpertjobs-career-draft.json';anchor.click();
  window.setTimeout(()=>URL.revokeObjectURL(url),1000);
  setNotice('Local draft downloaded. Nothing has been sent to XpertJobs. Select the file yourself in Career Studio.');
 }
 return <details className="rounded-xl border bg-card p-5"><summary className="cursor-pointer font-semibold"><FileText className="inline size-5 mr-2 text-primary"/>Prepare a portable XpertJobs CV draft</summary>
  <div className="mt-4 space-y-4">
   <p className="text-sm text-muted-foreground">Enter only professional facts you choose to include. No student ID, name, contact details, academic record or grades are retrieved or included automatically. Do not enter personal or sensitive information, client/patient/learner records or third-party details. This local file is not a verified credential or application.</p>
   <div className="grid gap-3 md:grid-cols-2">{fields.map(([key,label])=><label key={key} className="block text-sm font-semibold">{label}{key==='role'||key==='skills'?<Input className="mt-1" maxLength={CV_FIELDS[key]} value={draft[key]} onChange={e=>update(key,e.target.value)}/>:<Textarea className="mt-1" rows={3} maxLength={CV_FIELDS[key]} value={draft[key]} onChange={e=>update(key,e.target.value)}/>}</label>)}</div>
   <label className="flex items-start gap-2 text-sm"><input className="mt-1" type="checkbox" checked={reviewed} onChange={e=>setReviewed(e.target.checked)}/>I have reviewed these facts and removed sensitive or confidential information. I want to download this local draft myself.</label>
   <div className="flex flex-wrap gap-2"><Button type="button" disabled={!reviewed||!draft.role.trim()} onClick={download}><Download className="size-4 mr-2"/>Download career draft</Button><Button type="button" variant="outline" onClick={()=>{setDraft(blank);setReviewed(false);setNotice('Draft cleared.');}}>Clear draft</Button><Button variant="outline" asChild><a href="https://xpertjobs.co.uk/career-studio" target="_blank" rel="noopener noreferrer">Open XpertJobs Career Studio</a></Button></div>
   <p role="status" className="text-sm text-muted-foreground">{notice}</p>
  </div>
 </details>;
}
