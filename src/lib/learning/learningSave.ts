import {db} from '@/lib/db';
import {parseZonedAcademicTimestamp} from '@/lib/academicTime';
import {labReceiptId} from '@/lib/practicalLabScope';

export type LearningSaveKind = 'plan' | 'activity' | 'attempt' | 'review';
export type LearningSaveReceipt = Readonly<{id:string;kind:LearningSaveKind}>;
type Value = string | boolean | null;
export type LearningSaveRequest = Readonly<{
 kind:LearningSaveKind;
 table:'unipathway_learning_plans'|'unipathway_learning_tasks'|'unipathway_learning_attempts';
 filters:Readonly<Record<string,string>>;
 expected:Readonly<Record<string,Value>>;
 rpc:string;
 args:Readonly<Record<string,Value>>;
 /** Recheck optional curriculum scope only when a new write is needed. */
 beforeSend?:()=>Promise<void>;
}>;

export class LearningInputIssue extends Error {}
export class LearningSaveIssue extends Error {}

/** Store primitive values independently of editable form state. The original
 * request remains the sole retry payload until its stored receipt is verified. */
export function freezeLearningSave(request:LearningSaveRequest):LearningSaveRequest {
 return Object.freeze({...request,filters:Object.freeze({...request.filters}),
  expected:Object.freeze({...request.expected}),args:Object.freeze({...request.args})});
}

function requireCurrent(current:()=>boolean){
 if(!current())throw new LearningSaveIssue('The learning workspace changed.');
}

/** A read-only receipt check. A missing row is not proof that an earlier
 * request was cancelled. A conflicting row must never trigger another write. */
export async function readLearningSave(request:LearningSaveRequest,current:()=>boolean):Promise<LearningSaveReceipt|null>{
 requireCurrent(current);
 const fields=new Set(['id',...Object.keys(request.filters),...Object.keys(request.expected)]);
 if(request.kind==='review')for(const name of ['submitted_at','reviewed_at','outcome','feedback','reviewed_by'])fields.add(name);
 let query=db.from(request.table).select([...fields].join(','));
 for(const [key,value] of Object.entries(request.filters))query=query.eq(key,value);
 const result=await query.limit(2);
 requireCurrent(current);
 if(result.error||!Array.isArray(result.data)||result.data.length>1)throw new LearningSaveIssue('The recorded state could not be checked. Keep this workspace open and check again.');
 if(!result.data.length){
  if(request.kind==='review')throw new LearningSaveIssue('The exact practice record is unavailable. Ask your centre to check it before continuing.');
  return null;
 }
 const row=result.data[0];
 if(!row||!labReceiptId(row.id)||Object.entries(request.filters).some(([key,value])=>row[key]!==value))throw new LearningSaveIssue('The recorded reference does not match this request. Ask your centre to check it before continuing.');
 if(request.kind==='review'&&row.outcome===null&&row.feedback===null&&row.reviewed_by===null&&row.reviewed_at===null){
  const reviewFields=new Set(['outcome','feedback','reviewed_by']);
  if(Object.entries(request.expected).some(([key,value])=>!reviewFields.has(key)&&row[key]!==value))throw new LearningSaveIssue('The practice record does not match this review. Ask your centre to check it before continuing.');
  const submitted=parseZonedAcademicTimestamp(row.submitted_at);
  if(submitted===null||submitted>Date.now())throw new LearningSaveIssue('The practice submission date could not be verified. Ask your centre to check it.');
  return null;
 }
 if(Object.entries(request.expected).some(([key,value])=>row[key]!==value))throw new LearningSaveIssue('The recorded details do not match this request. Your original entries are retained; ask your centre to check the record.');
 if(request.kind==='review'){
  const submitted=parseZonedAcademicTimestamp(row.submitted_at),reviewed=parseZonedAcademicTimestamp(row.reviewed_at);
  if(submitted===null||reviewed===null||reviewed<submitted||reviewed>Date.now())throw new LearningSaveIssue('The review dates could not be verified. Your original review is retained.');
 }
 return {id:row.id,kind:request.kind};
}

/** Reconcile before every retry, and verify the stored content after sending.
 * A transport response alone never establishes that a learning save succeeded. */
export async function sendLearningSave(request:LearningSaveRequest,current:()=>boolean,onSending:()=>void):Promise<LearningSaveReceipt>{
 const existing=await readLearningSave(request,current);
 if(existing)return existing;
 await request.beforeSend?.();
 requireCurrent(current);
 onSending();
 // A rejected or lost transport response can still follow a committed write.
 // Always try the exact readback, without generating another request identity.
 try{await db.rpc(request.rpc,{...request.args});}catch{/* Confirm through the stored record below. */}
 requireCurrent(current);
 const receipt=await readLearningSave(request,current);
 if(!receipt)throw new LearningSaveIssue('No matching receipt is visible yet. Keep this workspace open and check again, or retry the same request.');
 return receipt;
}
