import {useState} from 'react';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';

const prompts=['Learning outcome','Supervised activity','Location and weekly hours','Supervisor role','Safe working arrangements','How progress will be reviewed'];
export default function PlacementBrief({disabled,append}:{disabled:boolean;append:(text:string)=>void}){
 const [values,set]=useState(()=>prompts.map(()=>''));
 const brief=prompts.map((label,i)=>label+' · '+values[i].trim()).join('\n');
 return <details className="mt-3 rounded-xl border p-3">
  <summary className="min-h-11 cursor-pointer py-2 font-semibold">Plan an internship or work experience brief</summary>
  <p className="text-sm">Describe roles and tasks without personal details. Adding the brief leaves the vacancy as a draft and requires a separate save.</p>
  <div className="my-3 grid gap-3 md:grid-cols-2">{prompts.map((label,i)=><label key={label} className="text-sm">{label}
   <Input value={values[i]} disabled={disabled} maxLength={180} onChange={e=>set(values.map((v,j)=>j===i?e.target.value:v))}/>
  </label>)}</div>
  <Button type="button" variant="outline" disabled={disabled||values.some(v=>v.trim().length<3)} onClick={()=>{append(brief);set(prompts.map(()=>''))}}>Add to description</Button>
 </details>;
}
