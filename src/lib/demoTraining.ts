import type {UserRole} from '@/types/platform';
import {KNOWN_UNIPATHWAY_ROLES} from '@/lib/roleMembership';

/** Public practice entry, not a password or an institutional authentication credential. */
export const TRAINING_ENTRY_CODE='UNIPATHWAY';
export function acceptsTrainingCode(value:string){return value.trim().toUpperCase()===TRAINING_ENTRY_CODE;}
export const trainingRoleLabels:Record<UserRole,string>={
 superadmin:'Super Admin',centre_director:'Centre Director',admissions_admin:'Admissions Admin',office_admin:'Office Administrator',hr_officer:'HR Officer',secretary:'Secretary',lecturer:'Lecturer',assessor:'Assessor',programme_leader:'Programme Leader',iqa_officer:'IQA / QA Officer',awarding_body_eqa:'Awarding Body / EQA',welfare_officer:'Welfare Officer',security_officer:'Security Officer',exams_officer:'Exams Officer',finance_officer:'Finance Officer',marketing_officer:'Marketing Officer',agent:'Agent',student:'Student',parent_guardian:'Parent / Guardian',university_partner:'University Partner',employer_partner:'Employer Partner',
};
type Step={status:string;role:UserRole;action:string};
type Workflow={id:string;title:string;description:string;entityLabel:string;examples:readonly string[];steps:readonly Step[];finished:string;provider?:boolean};
const step=(status:string,role:UserRole,action:string):Step=>({status,role,action});
export const trainingWorkflows:readonly Workflow[]=[
 {id:'centres',title:'Centre onboarding',description:'Practice reviewing a fictional centre and authorising its internal readiness.',entityLabel:'Sample centre',examples:['Demo Jhelum Centre','Demo Lahore Centre','Demo Karachi Centre'],steps:[step('Proposed','superadmin','Review centre setup'),step('Reviewed','centre_director','Confirm readiness')],finished:'Readiness recorded'},
 {id:'admissions',title:'Admissions and enrolment',description:'Follow a referral from enquiry to a synthetic enrolment. An approval does not take payment.',entityLabel:'Sample programme',examples:['Class 10 Mathematics','IELTS preparation','ACCA preparation','Technology and AI'],steps:[step('Referral draft','agent','Refer learner'),step('Referred','admissions_admin','Review application'),step('Under review','centre_director','Approve application'),step('Approved','admissions_admin','Record enrolment')],finished:'Enrolled in practice'},
 {id:'curriculum',title:'Programme and lesson planning',description:'Review curriculum and draft learning material before a programme leader approves it.',entityLabel:'Sample subject',examples:['Python foundations','English writing','Business accounting'],steps:[step('Plan draft','programme_leader','Approve teaching outline'),step('Outline approved','lecturer','Prepare lesson'),step('Lesson prepared','programme_leader','Review lesson for release')],finished:'Practice lesson ready'},
 {id:'classroom',title:'Classes and attendance',description:'Schedule a sample lesson, practise joining and verify a fictional attendance record. No meeting is created.',entityLabel:'Sample class',examples:['Tuition group A','IELTS speaking group B','Cloud skills group C'],steps:[step('Class draft','lecturer','Publish practice class'),step('Scheduled','student','Record practice attendance'),step('Attendance submitted','lecturer','Verify attendance')],finished:'Attendance reviewed'},
 {id:'coursework',title:'Coursework and independent quality',description:'Work through publication, submission, marking and independent quality review. No real marks are issued.',entityLabel:'Sample coursework',examples:['Algebra exercise','Business case study','English writing task','Python practice'],steps:[step('Brief draft','lecturer','Publish practice brief'),step('Published','student','Submit practice work'),step('Submitted','assessor','Record practice feedback'),step('Marked','iqa_officer','Approve practice feedback'),step('Quality reviewed','awarding_body_eqa','Record external sample review')],finished:'Practice quality cycle complete'},
 {id:'staffing',title:'Recruitment and staffing',description:'Practise a candidate review and director decision. No employee record or employment offer is created.',entityLabel:'Sample position',examples:['Mathematics tutor','IELTS tutor','Technology tutor','Office assistant'],steps:[step('Candidate draft','hr_officer','Record recruitment review'),step('Reviewed','centre_director','Approve practice appointment')],finished:'Practice decision recorded'},
 {id:'office',title:'Office and appointments',description:'Coordinate a fictional learner appointment with the office and secretary.',entityLabel:'Sample service',examples:['Centre visit','Course advice appointment','Document review'],steps:[step('Request draft','secretary','Log request'),step('Logged','office_admin','Schedule practice appointment'),step('Scheduled','secretary','Record completion')],finished:'Appointment closed'},
 {id:'welfare',title:'Guardian and welfare support',description:'Practise a non-sensitive support request and a reviewed response using fictional information only.',entityLabel:'Sample support request',examples:['Study routine discussion','Attendance conversation','Learning support request'],steps:[step('Request draft','parent_guardian','Request support'),step('Requested','welfare_officer','Record support review'),step('Reviewed','parent_guardian','Acknowledge guidance')],finished:'Practice support acknowledged'},
 {id:'security',title:'Visitors and safety register',description:'Practise reviewing a fictional visitor record. No camera, alarm, door or hardware is connected.',entityLabel:'Sample visitor purpose',examples:['Supplier appointment','Centre tour','Maintenance visit'],steps:[step('Expected visit','security_officer','Record practice arrival'),step('Arrived','security_officer','Record practice departure'),step('Departed','centre_director','Review visitor record')],finished:'Visitor record reviewed'},
 {id:'exams',title:'Exam operations',description:'Practise a sample candidate schedule and attendance decision. No examination entry is made.',entityLabel:'Sample exam',examples:['Mathematics mock','IELTS practice test','Accounting mock'],steps:[step('Session draft','exams_officer','Schedule practice exam'),step('Scheduled','student','Acknowledge practice exam'),step('Acknowledged','exams_officer','Record practice completion')],finished:'Practice exam completed'},
 {id:'finance',title:'Fees and reconciliation',description:'Practise preparing an invoice and reviewing a synthetic settlement, with no payment gateway or money.',entityLabel:'Sample fee',examples:['Tuition fee','IELTS preparation fee','Technology course fee'],steps:[step('Invoice draft','finance_officer','Issue practice invoice'),step('Issued','student','Record simulated payment'),step('Simulated payment','finance_officer','Reconcile practice receipt')],finished:'Practice receipt reconciled'},
 {id:'marketing',title:'Marketing and referrals',description:'Review sample campaigns and their resulting referral activity. No campaign or messages are sent.',entityLabel:'Sample campaign',examples:['January Jhelum intake','Online tuition campaign','IELTS preparation campaign'],steps:[step('Campaign draft','marketing_officer','Submit campaign for review'),step('Under review','centre_director','Approve practice campaign'),step('Approved','agent','Record practice referral')],finished:'Practice campaign reviewed'},
 {id:'suppliers',title:'Suppliers and procurement',description:'Multiple fictional suppliers for equipment, learning materials and IT. Follow a request through review and simulated reconciliation.',entityLabel:'Sample supplier',examples:['Demo AV & Headsets','Demo Learning Materials','Demo Cloud Services','Demo Facilities Supply'],provider:true,steps:[step('Purchase request draft','office_admin','Submit purchase request'),step('Requested','secretary','Check practice request'),step('Checked','centre_director','Approve practice purchase'),step('Approved','finance_officer','Record simulated supplier receipt')],finished:'Practice procurement complete'},
 {id:'university',title:'University progression',description:'Practise an agent referral, a university partner review and a recorded admissions outcome; no actual university offer.',entityLabel:'Sample partner',examples:['Demo North University','Demo International College','Demo Global Institute'],provider:true,steps:[step('Progression draft','agent','Submit practice referral'),step('Referred','university_partner','Review practice application'),step('Reviewed','admissions_admin','Record practice outcome')],finished:'Practice outcome recorded'},
 {id:'employer',title:'Employer and placements',description:'Practise publishing a fictional opportunity, application and employer review. No real vacancy or application is created.',entityLabel:'Sample employer',examples:['Demo Technology Studio','Demo Business Services','Demo Engineering Group'],provider:true,steps:[step('Opportunity draft','employer_partner','Publish practice opportunity'),step('Published','student','Apply in practice'),step('Applied','employer_partner','Record practice selection')],finished:'Practice selection recorded'},
 {id:'labs',title:'Language and technology lab access',description:'Practise reviewing a lab request. No cloud resources, recording or external cost is incurred.',entityLabel:'Sample lab supplier',examples:['Demo Language Lab','Demo Coding Lab','Demo Cloud Lab'],provider:true,steps:[step('Lab request draft','student','Request practice lab'),step('Requested','lecturer','Review practice lab request'),step('Reviewed','programme_leader','Approve practice lab')],finished:'Practice lab approved'},
 {id:'ai',title:'AI assistant approval rehearsal',description:'A deterministic workflow for practising proposed AI actions, independent checking and human approval. No LLM, MCP endpoint or model provider is called.',entityLabel:'Sample AI task',examples:['Lesson outline proposal','Admissions response proposal','Study reminder proposal'],steps:[step('Proposal draft','programme_leader','Prepare sample proposal'),step('Proposed','lecturer','Review sample source'),step('Source reviewed','centre_director','Approve practice proposal')],finished:'Human review recorded'},
];
export type TrainingRecord={id:string;workflow:string;entity:string;stage:number};
export type TrainingEvent={sequence:number;role:UserRole;recordId:string;workflow:string;action:string;status:string};
export type TrainingState={records:readonly TrainingRecord[];events:readonly TrainingEvent[];nextRecord:number;nextEvent:number};
const workflowFor=(id:string)=>trainingWorkflows.find(w=>w.id===id);
export const workflowsForRole=(role:UserRole)=>trainingWorkflows.filter(w=>w.steps.some(s=>s.role===role));
export const trainingStatus=(record:TrainingRecord)=>{const w=workflowFor(record.workflow);return w?w.steps[record.stage]?.status??w.finished:'Unknown practice record';};
export const trainingNext=(record:TrainingRecord)=>workflowFor(record.workflow)?.steps[record.stage];
export function newTrainingState():TrainingState{
 const records:TrainingRecord[]=[];let nextRecord=1;
 for(const w of trainingWorkflows){
  // A sample at each actionable stage plus a completed example lets every role
  // practise immediately; all changes are visible when switching training roles.
  for(let stage=0;stage<=w.steps.length;stage++){
   records.push({id:'TR-'+String(nextRecord++).padStart(3,'0'),workflow:w.id,entity:w.examples[stage%w.examples.length],stage});
  }
 }
 return {records,events:[],nextRecord,nextEvent:1};
}
export type TrainingCommand=
 |{kind:'add';role:UserRole;workflow:string;entity:string}
 |{kind:'advance';role:UserRole;recordId:string;expectedStage:number};
export type TrainingResult={ok:true;state:TrainingState;message:string}|{ok:false;state:TrainingState;message:string};
const failure=(state:TrainingState,message:string):TrainingResult=>({ok:false,state,message});
function withEvent(state:TrainingState,records:readonly TrainingRecord[],role:UserRole,record:TrainingRecord,action:string,nextRecord=state.nextRecord):TrainingResult{
 const status=trainingStatus(record);
 const event:TrainingEvent={sequence:state.nextEvent,role,recordId:record.id,workflow:record.workflow,action,status};
 return {ok:true,state:{records,events:[event,...state.events].slice(0,200),nextRecord,nextEvent:state.nextEvent+1},message:record.id+' · '+status+' (practice only)'};
}
/** Local, immutable exercise state machine; no network, auth, persistent storage,
 * real permissions, payments, student data, provider or AI side effects. */
export function applyTrainingCommand(state:TrainingState,command:TrainingCommand):TrainingResult{
 if(!KNOWN_UNIPATHWAY_ROLES.includes(command.role))return failure(state,'Unknown training role.');
 if(command.kind==='add'){
  const w=workflowFor(command.workflow);
  const stage=w?.steps.findIndex(s=>s.role===command.role)??-1;
  if(!w||stage<0||!w.examples.includes(command.entity))return failure(state,'Choose an available sample for this role.');
  if(state.records.filter(r=>r.workflow===w.id).length>=18)return failure(state,'This practice workflow has reached its record limit. Reset the practice session to start again.');
  const record={id:'TR-'+String(state.nextRecord).padStart(3,'0'),workflow:w.id,entity:command.entity,stage};
  return withEvent(state,[...state.records,record],command.role,record,'Added sample at current role stage',state.nextRecord+1);
 }
 if(command.kind!=='advance')return failure(state,'Unknown practice action.');
 const record=state.records.find(r=>r.id===command.recordId);
 const next=record&&trainingNext(record);
 if(!record||record.stage!==command.expectedStage||!next||next.role!==command.role)return failure(state,'That action is no longer available for this practice role and record.');
 const updated={...record,stage:record.stage+1};
 return withEvent(state,state.records.map(r=>r.id===record.id?updated:r),command.role,updated,next.action);
}
