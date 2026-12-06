/** Independent UniPathway lesson plans. These are teaching templates, not scheduled lessons,
 * bookings, official IELTS content or a verified score. No provider or database writes. */
import {IELTS_UNITS, type IeltsTrack} from './ieltsCurriculum';
import {verifyStudioSessions, type StudioSession} from './classroomStudio';
export type LessonTemplate={title:string;before:string;live:string;after:string};
const weeks:ReadonlyArray<readonly LessonTemplate[]>=[
 [
 {title:'Starting-point diagnostic',before:'Write your purpose for taking IELTS and collect any published entry requirements.',live:'Try a short original reading, listening and writing sample; discuss strengths and uncertainties with your tutor.',after:'Record two areas to practise and one question for your tutor.'},
 {title:'Language foundations',before:'Collect five words from a short English text and use each in a sentence.',live:'Practise sentence accuracy, paraphrasing and describing your study or work experience in pairs.',after:'Rewrite three sentences using the tutor’s corrections.'},
 {title:'Personal study strategy',before:'Review your diagnostic notes and bring a proposed target band.',live:'Agree a realistic practice routine; distinguish overall and individual component requirements.',after:'Update your saved study plan and identify your next practice activity.'},
 ],
 [
 {title:'Predicting answers',before:'Preview the instructions of an authorised listening exercise and identify expected answer types.',live:'Practise predicting names, numbers, dates and places; discuss corrections and distractors.',after:'Replay authorised practice audio for learning and log three missed details.'},
 {title:'Following directions',before:'Review expressions for position, direction and sequence.',live:'Use tutor-created map and note-completion tasks; compare evidence with your partner.',after:'Write and speak a short set of directions to a familiar place.'},
 {title:'Listening under time pressure',before:'Review spelling and permitted word limits.',live:'Complete an authorised listening activity with one playback, then analyse errors in small groups.',after:'Repeat your weakest question type using the Listening Lab and submit a reflection.'},
 ],
 [
 {title:'Skimming for structure',before:'Read the headings of an original or licensed article and predict its purpose.',live:'Identify main ideas, compare paragraph summaries and distinguish topic from supporting details.',after:'Summarise a new short passage in two sentences.'},
 {title:'Finding precise evidence',before:'Collect examples of paraphrases and synonyms.',live:'Locate evidence for matching, short-answer and True/False/Not Given tasks; explain each choice.',after:'Record the evidence line for every corrected answer.'},
 {title:'Timed reading strategies',before:'Plan time allocation for three passages.',live:'Complete a timed practice section and compare question-order and skipping strategies.',after:'Use the Reading Lab and identify one recurring error pattern.'},
 ],
 [
 {title:'Task 1 structure',before:'Review the purpose of Academic Task 1 or General Training letters.',live:'Compare original responses and plan an overview or a clear letter purpose, depending on your track.',after:'Draft an introduction and outline; check that every point is supported.'},
 {title:'Precision and organisation',before:'Prepare useful comparison language or appropriate letter phrases.',live:'Practise accurate data descriptions or letter tone; edit sentence order with peers.',after:'Rewrite two paragraphs using feedback and remove unsupported claims.'},
 {title:'Timed Task 1 tutorial',before:'Review the task instructions and official writing criteria.',live:'Write an original timed response, then review task fulfilment, coherence, vocabulary and grammar.',after:'Submit the response for tutor feedback and record one improvement goal.'},
 ],
 [
 {title:'Planning an argument',before:'List reasons and examples for an original discussion question.',live:'Identify the task demand, compare positions and create a concise essay plan.',after:'Write a clear thesis and two topic sentences.'},
 {title:'Developing ideas',before:'Bring a paragraph with a claim and supporting example.',live:'Evaluate relevance and logical progression; practise linking evidence to claims in peer review.',after:'Revise one paragraph and explain why the changes improve clarity.'},
 {title:'Timed Task 2 and feedback',before:'Review your plan and common grammar errors.',live:'Complete an original timed essay; discuss the four writing criteria and revision priorities.',after:'Submit your essay and apply tutor feedback to a new draft.'},
 ],
 [
 {title:'Natural interview answers',before:'Prepare brief notes about familiar study, work or everyday topics.',live:'Practise Part 1 in pairs; extend answers with reasons and examples rather than memorised scripts.',after:'Speak a new 60-second answer and review clarity without assigning yourself a band.'},
 {title:'Long turn and cue cards',before:'Choose an original topic and practise a one-minute outline.',live:'Take two-minute turns; the tutor observes fluency, language range and pronunciation.',after:'Record a fresh response in Speaking Practice if you consent to sharing it.'},
 {title:'Discussion and tutor observation',before:'Collect two viewpoints on a relevant social or academic topic.',live:'Practise Part 3 follow-up questions, qualification of opinions and a tutor-observed rehearsal.',after:'Review human feedback and choose a specific pronunciation or fluency exercise.'},
 ],
 [
 {title:'Timed Listening and Reading',before:'Review question types and choose authorised materials.',live:'Attempt timed sections; compare raw accuracy and error categories without claiming an official band.',after:'Write an error log with three strategies for your next attempt.'},
 {title:'Writing and Speaking rehearsal',before:'Review your previous tutor feedback and official criteria.',live:'Complete timed original writing and a speaking rehearsal; collect observations separately.',after:'Submit work or consented audio for human review.'},
 {title:'Mock review clinic',before:'Bring recent practice results and your error log.',live:'Discuss the reasons for recurring mistakes and choose targeted exercises for the final week.',after:'Review the mock rehearsal record with your tutor; do not equate a partial exercise with a full mock.'},
 ],
 [
 {title:'Targeted revision',before:'Choose two priorities from actual tutor feedback.',live:'Revisit difficult questions and practise corrected answers with a tutor.',after:'Write your next three practice steps.'},
 {title:'Final tutor consultation',before:'Collect the actual overall and component requirements for your intended destination.',live:'Compare available practice evidence with your goals and discuss whether more preparation is needed.',after:'Update your study plan and retain tutor recommendations.'},
 {title:'Exam preparation and next steps',before:'Check the official test type, booking and identification guidance.',live:'Review timing, exam-day routines and remaining concerns; agree a personal follow-up plan.',after:'Book only through an authorised provider when appropriate; no score or admission is guaranteed.'},
 ]
];
export const IELTS_TEACHING_FORMATS=[
 {name:'Guided cohort',duration:'90 minutes',description:'Three planned lessons each week across eight weeks. Actual timetable and attendance allocation are confirmed by your centre.'},
 {name:'Individual tutorial',duration:'25 minutes · suggested',description:'Focused speaking observation or writing feedback. Request arrangements from your tutor; not an instant booking.'},
 {name:'Independent practice',duration:'10–25 minutes · suggested',description:'Prepare vocabulary, rehearse spoken answers, use the language lab and apply feedback between classes.'}
] as const;
export const IELTS_LIVE_RUN_OF_SHOW=[
 {minutes:10,label:'Review preparation and goals'},
 {minutes:20,label:'Tutor demonstration and worked examples'},
 {minutes:35,label:'Active practice, pair work or timed activity'},
 {minutes:15,label:'Feedback and corrections'},
 {minutes:10,label:'Review and agree follow-up'}
] as const;
export function lessonTemplates(week:number,track:IeltsTrack):readonly LessonTemplate[]{
 if(!Number.isInteger(week)||week<1||week>IELTS_UNITS.length)throw Error('Unknown IELTS week');
 const selected=weeks[week-1];
 if(week!==4)return selected;
 return selected.map(item=>({...item,live:item.live+(track==='academic'?' Use original visual data or process tasks.':' Use original letters with a defined audience and purpose.')}));
}
export function nextIeltsStudyWeek(completed:ReadonlySet<number>):number|null{
 return IELTS_UNITS.find(unit=>!completed.has(unit.week))?.week??null;
}
export type IeltsAgendaSession=StudioSession&{teams_sync_status:string};
export function readIeltsAgenda(rows:unknown,tenant:string):IeltsAgendaSession[]{
 const verified=verifyStudioSessions(rows,tenant);
 for(const s of verified){if(!/\bIELTS\b/i.test(s.title)||typeof (s as IeltsAgendaSession).teams_sync_status!=='string')throw Error('Unverified IELTS class');}
 return verified as IeltsAgendaSession[];
}
export const ieltsClassState=(s:IeltsAgendaSession)=>s.delivery_mode==='in_class'?'Physical classroom · no Teams required':s.teams_sync_status==='setup_required'?'Room planned · Microsoft setup pending':s.teams_sync_status==='synced'?'Microsoft delivery recorded':'Meeting delivery not confirmed';
