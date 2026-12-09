import {Textarea} from '@/components/ui/textarea';
import {formatStructuredDiagnostic,parseStructuredDiagnostic,structuredDiagnosticFields,structuredDiagnosticLength,type StructuredDiagnosticEvidence} from '@/lib/learning/structuredDiagnostic';

type Props={learnerName:string;value:StructuredDiagnosticEvidence;disabled?:boolean;onChange:(value:StructuredDiagnosticEvidence)=>void};

export function StructuredDiagnosticFields({learnerName,value,disabled=false,onChange}:Props){
  const update=(key:keyof StructuredDiagnosticEvidence,next:string)=>onChange({...value,[key]:next});
  return <fieldset disabled={disabled} className="min-w-0 space-y-3 rounded-lg border bg-muted/20 p-3">
    <legend className="px-1 text-sm font-semibold">Structured diagnostic for {learnerName}</legend>
    <p className="text-xs text-muted-foreground">Record the task and the learner’s actual response first. Add support, misconceptions and the next teaching step where observed. Do not infer ability from an unattempted task.</p>
    {structuredDiagnosticFields.map(([key,label])=><label key={key} className="block min-w-0 text-sm font-medium">
      {label}{(key==='taskPresented'||key==='learnerResponse')&&<span className="ml-1 text-xs text-muted-foreground">(required)</span>}
      <Textarea className="mt-1 min-h-20 text-sm" rows={key==='taskPresented'?2:3} maxLength={key==='learnerResponse'?1800:900} aria-label={label+' for '+learnerName} value={value[key]} onChange={event=>update(key,event.target.value)} placeholder={key==='taskPresented'?'What exact question, task or practical activity was presented?':key==='learnerResponse'?'What did the learner say, write, calculate, demonstrate or leave incomplete?':key==='supportUsed'?'Record hints, prompts, tools or resources provided.':'Add only what was actually observed.'}/>
    </label>)}
    <p className="text-right text-xs text-muted-foreground" aria-live="polite">{structuredDiagnosticLength(formatStructuredDiagnostic(value))} / 4,000 characters</p>
  </fieldset>;
}

export function StructuredDiagnosticSummary({value}:{value:string}){
  const fields=parseStructuredDiagnostic(value);
  return <dl className="mt-1 grid min-w-0 gap-2 text-sm">
    {structuredDiagnosticFields.map(([key,label])=><div key={key} className="min-w-0">
      <dt className="text-xs font-semibold text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 whitespace-pre-wrap [overflow-wrap:anywhere]">{fields[key].trim()||'Not recorded'}</dd>
    </div>)}
  </dl>;
}
