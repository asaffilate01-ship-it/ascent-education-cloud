import {parseZonedAcademicTimestamp} from '@/lib/academicTime';
export type ReviewedSyllabus={id:string;tenant_id:string;module_id:string;awarding_body:string;examination:string;subject:string;specification_version:string;course_delivery_status:string;curriculum_reviewed_by:string;curriculum_reviewed_at:string};
export type ReviewedObjective={id:string;tenant_id:string;syllabus_id:string;objective_code:string;objective_text:string;topic:string;display_order:number;requires_supervised_practical:boolean};
export type TeachingObjective={syllabus:ReviewedSyllabus;objective:ReviewedObjective};
export type PracticeApproach='reinforcement'|'guided'|'extension';
const validText=(v:unknown,max:number,min=1):v is string=>typeof v==='string'&&v.trim().length>=min&&v.length<=max;
export function verifiedTeachingObjectives(syllabuses:unknown,objectives:unknown,tenant:string,module:string):TeachingObjective[]{
 if(!Array.isArray(syllabuses)||!Array.isArray(objectives)||syllabuses.length>10000||objectives.length>10000)throw Error('Unverified curriculum records');
 const parents=new Map<string,ReviewedSyllabus>(),ids=new Set<string>(),codes=new Set<string>(),positions=new Set<string>();
 for(const s of syllabuses){
  if(!s||!validText(s.id,128)||parents.has(s.id)||s.tenant_id!==tenant||s.module_id!==module||s.course_delivery_status!=='approved_for_tuition'||!validText(s.curriculum_reviewed_by,128)||parseZonedAcademicTimestamp(s.curriculum_reviewed_at)===null||!validText(s.awarding_body,160)||!validText(s.examination,160)||!validText(s.subject,160)||!validText(s.specification_version,120))throw Error('Unverified reviewed syllabus');
  parents.set(s.id,{...s});
 }
 const rows:TeachingObjective[]=[];
 for(const o of objectives){
  const s=parents.get(o?.syllabus_id),key=JSON.stringify([o?.syllabus_id,o?.objective_code]),position=JSON.stringify([o?.syllabus_id,o?.display_order]);
  if(!o||!s||o.tenant_id!==tenant||!validText(o.id,128)||ids.has(o.id)||codes.has(key)||positions.has(position)||!validText(o.objective_code,40)||!validText(o.objective_text,2000,15)||!validText(o.topic,120,2)||!Number.isInteger(o.display_order)||o.display_order<1||o.display_order>200||typeof o.requires_supervised_practical!=='boolean')throw Error('Unverified curriculum objective');
  ids.add(o.id);codes.add(key);positions.add(position);rows.push({syllabus:{...s},objective:{...o}});
 }
 return rows.sort((a,b)=>a.syllabus.subject.localeCompare(b.syllabus.subject)||a.syllabus.specification_version.localeCompare(b.syllabus.specification_version)||a.objective.display_order-b.objective.display_order||a.objective.id.localeCompare(b.objective.id));
}
export const practiceApproaches:Record<PracticeApproach,{label:string;guidance:string}>={
 reinforcement:{label:'Reinforcement',guidance:'Work through a tutor-selected foundation example. Explain each step, identify the misconception, then attempt a similar problem without hints. Ask the tutor for help if the method is still unclear.'},
 guided:{label:'Guided application',guidance:'Apply the shared learning objective to a tutor-selected worked example, then complete a comparable independent activity. Explain your decisions and check the result against the success criteria.'},
 extension:{label:'Extension challenge',guidance:'Apply the same learning objective to a more unfamiliar or complex tutor-selected scenario. Compare approaches, justify your choices and independently check the result. Explain any limitations.'},
};
export function objectiveSource(entry:TeachingObjective){
 const {syllabus:s,objective:o}=entry;
 return ['Shared curriculum reference: '+s.awarding_body+' / '+s.examination+' / '+s.subject,'Specification version: '+s.specification_version,'Objective '+o.objective_code+': '+o.objective_text,'Syllabus reference: '+s.id+' · Objective reference: '+o.id].join('\n');
}
export function objectiveFingerprint(entry:TeachingObjective){
 return JSON.stringify([entry.syllabus.id,entry.syllabus.tenant_id,entry.syllabus.module_id,entry.syllabus.awarding_body,entry.syllabus.examination,entry.syllabus.subject,entry.syllabus.specification_version,entry.syllabus.course_delivery_status,entry.syllabus.curriculum_reviewed_by,entry.syllabus.curriculum_reviewed_at,entry.objective.id,entry.objective.syllabus_id,entry.objective.objective_code,entry.objective.objective_text,entry.objective.topic,entry.objective.display_order,entry.objective.requires_supervised_practical]);
}
export function individualPracticeDraft(entry:TeachingObjective,approach:PracticeApproach){
 const variant=practiceApproaches[approach];
 const instruction=[objectiveSource(entry),'Practice approach: '+variant.label,variant.guidance,entry.objective.requires_supervised_practical?'This objective requires supervised practical evidence. Complete practical work only with the approved tutor arrangements; written practice alone is not sufficient.':'','Tutor: specify the actual exercise, permitted resources and what the learner should demonstrate before assigning.'].filter(Boolean).join('\n\n');
 return {skill:(entry.objective.objective_code+' — '+entry.objective.topic).slice(0,160),instruction};
}
export function reviewedPracticeInstruction(entry:TeachingObjective,approach:PracticeApproach,authored:string){
 const actual=authored.trim();
 if(actual.length<15)throw Error('Specify the actual individual activity before assigning it.');
 const instruction=[objectiveSource(entry),'Practice approach: '+practiceApproaches[approach].label,entry.objective.requires_supervised_practical?'Supervised practical evidence required; written practice alone does not establish competence.':'','Tutor-assigned activity:\n'+actual].filter(Boolean).join('\n\n');
 if(instruction.length>6000)throw Error('The curriculum reference and activity together exceed the allowed length.');
 return instruction;
}
export const lessonPreparationMarker='[TUTOR PREPARATION REQUIRED]';
export function sharedLessonDraft(entry:TeachingObjective){
 return {title:(entry.objective.objective_code+' — '+entry.objective.topic).slice(0,200),body:[
 objectiveSource(entry),'Group learning session — tutor preparation draft',
 '1. Recall and diagnostic check: choose a short prior-knowledge task and record each learner’s actual starting point.',
 '2. Shared teaching: explain the learning objective, model an example and check for understanding.',
 '3. Guided group practice: select a relevant activity and pause to identify misconceptions.',
 '4. Individual follow-up: prepare reinforcement, guided application or extension on this same objective. Choose each activity from observed evidence, not a permanent ability label.',
 '5. Independent check: ask learners to explain or demonstrate the objective using an appropriate task.',
 '6. Feedback and next steps: record observed understanding in each individual learning plan and arrange reassessment as needed.',
 entry.objective.requires_supervised_practical?'Supervised practical evidence is required. Confirm equipment, safety and supervision before delivery.':'',
 lessonPreparationMarker+' Replace these planning prompts with subject-specific explanations, examples, timings, resources and success criteria before publication.'
 ].filter(Boolean).join('\n\n')};
}
