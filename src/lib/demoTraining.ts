import type {UserRole} from '@/types/platform';
import {KNOWN_UNIPATHWAY_ROLES} from './roleMembership';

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

 {id:'attendance-corrections',title:'Attendance corrections',description:'Request a correction to a fictional attendance record; review the supporting reason before a separate decision.',entityLabel:'Sample attendance case',examples:['Mathematics register correction','IELTS late arrival review','Cloud class attendance query'],steps:[step('Correction draft','student','Request attendance correction'),step('Requested','lecturer','Review attendance evidence'),step('Evidence reviewed','centre_director','Record correction decision')],finished:'Practice correction recorded'},
 {id:'resource-release',title:'Class resource and recording release',description:'Practise checking consent, material rights and class completion before releasing a fictional resource. No recording or file is uploaded.',entityLabel:'Sample resource',examples:['Python class notes','IELTS speaking recording example','Mathematics worksheet'],steps:[step('Release draft','lecturer','Request practice release'),step('Requested','programme_leader','Review resource and rights evidence'),step('Reviewed','centre_director','Approve sample release'),step('Approved','student','Acknowledge sample material')],finished:'Practice resource acknowledged'},
 {id:'appeals',title:'Grade appeals and independent review',description:'Practise an appeal, allocation and independent review; only the fictional outcome is released.',entityLabel:'Sample assessment appeal',examples:['Business assessment review','English coursework review','Computing assignment review'],steps:[step('Appeal draft','student','Submit practice appeal'),step('Submitted','programme_leader','Allocate sample review'),step('Allocated','iqa_officer','Record independent practice review'),step('Reviewed','centre_director','Sign off practice outcome')],finished:'Practice appeal outcome recorded'},
 {id:'permissions',title:'Staff role and permission review',description:'Request and review fictional staff capabilities without granting real permissions or changing any account.',entityLabel:'Sample capability request',examples:['Office coordination capability','Recruitment evidence capability','Classroom host capability'],steps:[step('Request draft','office_admin','Request sample capability'),step('Requested','centre_director','Review practice capability'),step('Reviewed','superadmin','Record practice access decision')],finished:'Practice permission decision recorded'},
 {id:'facilities',title:'Facilities inspection and maintenance',description:'Practise logging sample inspection findings and reviewing a maintenance request. This is not a safety certification.',entityLabel:'Sample facility asset',examples:['Demo emergency light','Demo classroom display','Demo access control reader','Demo UPS'],provider:true,steps:[step('Inspection draft','security_officer','Record practice observation'),step('Observation recorded','centre_director','Review sample maintenance'),step('Reviewed','office_admin','Record practice service request')],finished:'Practice service request recorded'},
 {id:'funding',title:'Sponsor funding and scholarships',description:'Review fictional sponsor support before a simulated financial decision; no real funding is disbursed.',entityLabel:'Sample funding sponsor',examples:['Demo Technology Sponsor','Demo Tuition Foundation','Demo Skills Fund'],provider:true,steps:[step('Funding draft','admissions_admin','Request sample funding'),step('Requested','centre_director','Review practice eligibility'),step('Reviewed','finance_officer','Record simulated funding approval')],finished:'Practice funding decision recorded'},
 {id:'communications',title:'Communications approval',description:'Draft and review a fictional institutional message. Nothing is emailed, texted or sent to a real recipient.',entityLabel:'Sample message',examples:['Sample class reminder','Sample visit acknowledgement','Sample course update'],steps:[step('Draft','secretary','Prepare sample message'),step('Prepared','admissions_admin','Review sample message'),step('Reviewed','centre_director','Approve practice message')],finished:'Practice message approved — not sent'},
 {id:'family-sharing',title:'Guardian learning access',description:'Practise requesting and reviewing a fictional guardian link without exposing real learner records.',entityLabel:'Sample guardian relationship',examples:['Demo guardian A','Demo guardian B','Demo guardian C'],steps:[step('Link draft','student','Request sample guardian link'),step('Requested','admissions_admin','Review sample guardian relationship'),step('Reviewed','parent_guardian','Acknowledge practice sharing')],finished:'Practice link reviewed'},
 {id:'exam-rosters',title:'Exam candidates and seating',description:'Rehearse a candidate roster, seat allocation and approval; no real exam booking or identity verification.',entityLabel:'Sample candidate group',examples:['Demo maths candidates','Demo IELTS candidates','Demo accounting candidates'],steps:[step('Roster draft','exams_officer','Prepare practice roster'),step('Roster prepared','centre_director','Review sample seating'),step('Reviewed','exams_officer','Record practice roster approval')],finished:'Practice roster approved'},
 {id:'provider-readiness',title:'Integration readiness and cloud labs',description:'Review a synthetic provider connection and record an isolated test decision. No credentials, network calls or cloud resources are used.',entityLabel:'Sample provider',examples:['Demo classroom meeting provider','Demo email service','Demo cloud lab provider','Demo payment gateway'],provider:true,steps:[step('Configuration draft','centre_director','Request practice connection review'),step('Requested','superadmin','Record sample test decision'),step('Test decision recorded','centre_director','Acknowledge practice readiness')],finished:'Practice readiness recorded — not connected'},
 {id:'learning-progress',title:'Learning plans and report review',description:'Practise setting a fictional learning target, recording progress and acknowledging teacher feedback.',entityLabel:'Sample learning objective',examples:['Demo algebra objective','Demo speaking objective','Demo programming objective'],steps:[step('Plan draft','lecturer','Set practice learning target'),step('Target set','student','Record sample progress'),step('Progress recorded','lecturer','Review practice progress'),step('Reviewed','parent_guardian','Acknowledge sample update')],finished:'Practice learning cycle complete'},
 {id:'refunds',title:'Refund and payment review',description:'Practise a correction request and finance review. No money or original institutional invoice is changed.',entityLabel:'Sample refund case',examples:['Demo tuition refund','Demo course cancellation','Demo duplicate receipt'],steps:[step('Refund draft','student','Request simulated refund'),step('Requested','finance_officer','Review practice receipt'),step('Reviewed','centre_director','Approve practice decision'),step('Approved','finance_officer','Record simulated refund')],finished:'Practice refund recorded'},
];
export type TrainingRecord={id:string;workflow:string;entity:string;stage:number;revision:number};
export type TrainingEvent={sequence:number;role:UserRole;recordId:string;workflow:string;kind:'add'|'advance'|'edit'|'catalogue'|'return';action:string;status:string};
export type TrainingState={records:readonly TrainingRecord[];events:readonly TrainingEvent[];examples:Readonly<Record<string,readonly string[]>>;nextRecord:number;nextEvent:number};
const workflowFor=(id:string)=>trainingWorkflows.find(w=>w.id===id);
export const workflowsForRole=(role:UserRole)=>trainingWorkflows.filter(w=>w.steps.some(s=>s.role===role));
export const MAX_TRAINING_EXAMPLES=12;
export const trainingExamples=(state:TrainingState,workflow:string):readonly string[]=>state.examples[workflow]||[];
export const canReviseTrainingRecord=(record:TrainingRecord,role:UserRole)=>trainingNext(record)?.role===role;
export const trainingStatus=(record:TrainingRecord)=>{const w=workflowFor(record.workflow);return w?w.steps[record.stage]?.status??w.finished:'Unknown practice record';};
export const trainingNext=(record:TrainingRecord)=>workflowFor(record.workflow)?.steps[record.stage];
/** Role-scoped, local task inbox. Derive from current records, never the
 * bounded activity log; handoffs and returned records update immediately. */
export function trainingTasksForRole(state:TrainingState,role:UserRole){
 return workflowsForRole(role).flatMap(workflow=>state.records.filter(record=>record.workflow===workflow.id&&trainingNext(record)?.role===role).map(record=>({
  record,workflowTitle:workflow.title,action:workflow.steps[record.stage].action,step:record.stage+1,totalSteps:workflow.steps.length,
 })));
}
export function newTrainingState():TrainingState{
 const records:TrainingRecord[]=[];let nextRecord=1;
 for(const w of trainingWorkflows){
  // A sample at each actionable stage plus a completed example lets every role
  // practise immediately; all changes are visible when switching training roles.
  for(let stage=0;stage<=w.steps.length;stage++){
   records.push({id:'TR-'+String(nextRecord++).padStart(3,'0'),workflow:w.id,entity:w.examples[stage%w.examples.length],stage,revision:0});
  }
 }
 return {records,events:[],examples:Object.fromEntries(trainingWorkflows.map(w=>[w.id,[...w.examples]])),nextRecord,nextEvent:1};
}
export type TrainingCommand=
 |{kind:'add';role:UserRole;workflow:string;entity:string}
 |{kind:'advance';role:UserRole;recordId:string;expectedStage:number;expectedRevision:number}
 |{kind:'add_example';role:UserRole;workflow:string}
 |{kind:'edit';role:UserRole;recordId:string;expectedStage:number;expectedRevision:number;expectedEntity:string;entity:string}
 |{kind:'return';role:UserRole;recordId:string;expectedStage:number;expectedRevision:number};
export type TrainingResult={ok:true;state:TrainingState;message:string}|{ok:false;state:TrainingState;message:string};
const failure=(state:TrainingState,message:string):TrainingResult=>({ok:false,state,message});
function withEvent(state:TrainingState,records:readonly TrainingRecord[],role:UserRole,record:TrainingRecord,kind:TrainingEvent['kind'],action:string,nextRecord=state.nextRecord):TrainingResult{
 const status=trainingStatus(record);
 const event:TrainingEvent={sequence:state.nextEvent,role,recordId:record.id,workflow:record.workflow,kind,action,status};
 return {ok:true,state:{...state,records,events:[event,...state.events].slice(0,200),nextRecord,nextEvent:state.nextEvent+1},message:record.id+' · '+status+' (practice only)'};
}
/** Local, immutable exercise state machine; no network, auth, persistent storage,
 * real permissions, payments, student data, provider or AI side effects. */
export function applyTrainingCommand(state:TrainingState,command:TrainingCommand):TrainingResult{
 if(!KNOWN_UNIPATHWAY_ROLES.includes(command.role))return failure(state,'Unknown training role.');
 if(command.kind==='add_example'){
  const w=workflowFor(command.workflow);
  if(!w||!w.steps.some(s=>s.role===command.role))return failure(state,'Choose an available practice workflow.');
  const examples=trainingExamples(state,w.id);
  if(examples.length>=MAX_TRAINING_EXAMPLES)return failure(state,'Sample directory limit reached. Reset the session to add more.');
  // Generated fictional names only; never accept an actual supplier or learner identity.
  const entity='Demo '+w.entityLabel.replace(/^Sample /i,'')+' '+String(examples.length+1).padStart(2,'0');
  if(examples.includes(entity))return failure(state,'Sample already exists.');
  const event:TrainingEvent={sequence:state.nextEvent,role:command.role,recordId:'CAT-'+w.id.toUpperCase()+'-'+String(examples.length+1).padStart(2,'0'),workflow:w.id,kind:'catalogue',action:'Added fictional directory entry',status:entity};
  return {ok:true,state:{...state,examples:{...state.examples,[w.id]:[...examples,entity]},events:[event,...state.events].slice(0,200),nextEvent:state.nextEvent+1},message:entity+' added to the practice directory. Select it when adding or editing a record.'};
 }
 if(command.kind==='add'){
  const w=workflowFor(command.workflow);
  const stage=w?.steps.findIndex(s=>s.role===command.role)??-1;
  if(!w||stage<0||!trainingExamples(state,w.id).includes(command.entity))return failure(state,'Choose an available sample for this role.');
  if(state.records.filter(r=>r.workflow===w.id).length>=18)return failure(state,'This practice workflow has reached its record limit. Reset the practice session to start again.');
  const record={id:'TR-'+String(state.nextRecord).padStart(3,'0'),workflow:w.id,entity:command.entity,stage,revision:0};
  return withEvent(state,[...state.records,record],command.role,record,'add','Added sample at current role stage',state.nextRecord+1);
 }
 if(!['advance','edit','return'].includes(command.kind))return failure(state,'Unknown practice action.');
 const record=state.records.find(r=>r.id===command.recordId);
 const next=record&&trainingNext(record);
 if(!record||record.stage!==command.expectedStage||record.revision!==command.expectedRevision||!next||next.role!==command.role)return failure(state,'That action is no longer available for this practice role and record.');
 if(command.kind==='edit'){
  if(record.entity!==command.expectedEntity||!trainingExamples(state,record.workflow).includes(command.entity)||record.entity===command.entity)return failure(state,'Choose a different current sample for this record.');
  const updated={...record,entity:command.entity,revision:record.revision+1};
  return withEvent(state,state.records.map(r=>r.id===record.id?updated:r),command.role,updated,'edit','Changed fictional record selection');
 }
 if(command.kind==='return'){
  if(record.stage===0)return failure(state,'This record is already at the first step.');
  const updated={...record,stage:record.stage-1,revision:record.revision+1};
  return withEvent(state,state.records.map(r=>r.id===record.id?updated:r),command.role,updated,'return','Returned sample for previous-step review');
 }
 const updated={...record,stage:record.stage+1,revision:record.revision+1};
 return withEvent(state,state.records.map(r=>r.id===record.id?updated:r),command.role,updated,'advance',next.action);
}
