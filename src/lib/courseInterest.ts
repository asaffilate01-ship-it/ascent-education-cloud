import {qualificationSelection} from './qualificationSelection';
import {knownQSCourse,qsCourseTitle} from './quantitySurveying';
import {knownPakistanAcademyCourse,academyCourseTitle} from './pakistanTradingAcademy';
/** Public course-interest routing. This is an enquiry, not confirmed admission. */
export const STUDY_AREAS = [
  {id:'tuition',label:'School tuition (Classes 9–12)',detail:'Matric, Intermediate, IGCSE, O Level and A Level'},
  {id:'qualifications',label:'UK qualification pathways (confirm your level)',detail:'Check the specific qualification, approval and entry requirements'},
  {id:'vocational',label:'Vocational, SIA and CPD enquiries',detail:'Practical and short-course options, subject to location and approval'},
  {id:'technology',label:'Technology and digital skills',detail:'Programming, AI, cybersecurity and cloud'},
  {id:'accounting',label:'Accounting and finance',detail:'Accounting, finance, trading education and professional exam preparation'},
  {id:'languages',label:'IELTS, German and other languages',detail:'Language learning and exam preparation'},
  {id:'construction',label:'Quantity surveying and construction',detail:'Measurement, BOQ, estimating, commercial management and retrofit cost skills'},
  {id:'creative',label:'Art, crafts and sewing',detail:'Creative and vocational skills'},
  {id:'aviation',label:'Aviation',detail:'Explore airport operations, passenger services and the role of a flight dispatcher. Ask admissions which routes are planned in Pakistan and whether any practical training or industry recognition is included.'},
  {id:'hospitality',label:'Hospitality',detail:'Hotel operations, guest services, food and beverage service and food hygiene'},
  {id:'travel',label:'Travel and tourism',detail:'Explore itinerary planning, ticketing and travel reservations. Ask which booking systems are available and whether the course includes supervised practice.'},
  {id:'beauty',label:'Beauty and wellness',detail:'Planned women’s training covers make-up, skincare, salon hygiene and client care. Check practical attendance and kit requirements before applying.'},
  {id:'health',label:'Health and social care',detail:'Explore communication, safeguarding and service administration. Check the qualification level and any workplace requirements with admissions.'},
  {id:'business',label:'Business and management',detail:'Compare routes in entrepreneurship, marketing and management. Check entry requirements for your preferred qualification level.'},
  {id:'markets',label:'Financial markets',detail:'Study financial markets and risk through simulations. This is education only and does not involve live trading.'},
] as const;

export const STUDY_MODES = [
  {id:'undecided',label:'Please advise me'},
  {id:'online',label:'Online across Pakistan'},
  {id:'centre',label:'In person in Jhelum, if available'},
  {id:'blended',label:'Blended online and centre-based study'},
] as const;

export const STUDY_LEVELS = [
  {id:'unsure',label:'Please advise me'},
  {id:'level-2',label:'Level 2'},
  {id:'level-3',label:'Level 3'},
  {id:'level-4',label:'Level 4'},
  {id:'level-5',label:'Level 5'},
  {id:'level-6',label:'Level 6'},
  {id:'short',label:'Short or vocational course'},
  {id:'school',label:'School year or board preparation'},
] as const;

export type CourseInterest = {area:string;mode?:string;level?:string;course?:string};
const find = <T extends {id:string}>(items:readonly T[],id:string|undefined|null):T|undefined =>
  items.find(item=>item.id===id);

/** Course titles originate in the public catalogue, not learner personal details. */
const knownQualification = (title?: string | null) => qualificationSelection.find(
  item => `${item.body} ${item.name}` === title
);

/** Preselect a real catalogue option and reject unrecognised URL values. */
export function courseInterestFromParams(params: URLSearchParams): CourseInterest {
  const qualification = knownQualification(params.get('course'));
  const academy = knownPakistanAcademyCourse(params.get('course'));
  const qs = knownQSCourse(params.get('course'));
  const area = qualification ? 'qualifications' : academy ? 'accounting' : qs ? 'construction' : find(STUDY_AREAS, params.get('area'))?.id || '';
  const level = qualification ? `level-${qualification.level}` : academy || qs ? 'short' : find(STUDY_LEVELS, params.get('level'))?.id || 'unsure';
  const mode = find(STUDY_MODES, params.get('mode'))?.id || 'undecided';
  return {area, level, mode, course: qualification ? `${qualification.body} ${qualification.name}` : academy ? academyCourseTitle(academy) : qs ? qsCourseTitle(qs) : undefined};
}

/** Only allow fixed public course choices in URLs, never personal data. */
export function courseInterestEnquiryUrl(interest:CourseInterest):string {
  const area=find(STUDY_AREAS,interest.area);
  if(!area)return '/contact?subject=Course+Enquiry';
  const params=new URLSearchParams({subject:'Course Enquiry',area:area.id});
  const course=area.id==='qualifications'?knownQualification(interest.course):undefined;
  if(course)params.set('course',`${course.body} ${course.name}`);
  const academy=area.id==='accounting'?knownPakistanAcademyCourse(interest.course):undefined;
  if(academy)params.set('course',academyCourseTitle(academy));
  const qs=area.id==='construction'?knownQSCourse(interest.course):undefined;
  if(qs)params.set('course',qsCourseTitle(qs));
  const mode=find(STUDY_MODES,interest.mode);
  const level=find(STUDY_LEVELS,interest.level);
  if(mode&&mode.id!=='undecided')params.set('mode',mode.id);
  if(level&&level.id!=='unsure')params.set('level',level.id);
  return `/contact?${params.toString()}#contact-form`;
}

/** Return to the chooser with only allowlisted study choices, never form personal data. */
export function courseInterestEditUrl(params: URLSearchParams): string {
  const interest = courseInterestFromParams(params);
  if (!interest.area) return '/apply';
  const enquiry = new URL(courseInterestEnquiryUrl(interest), 'https://example.invalid');
  enquiry.searchParams.delete('subject');
  return `/apply?${enquiry.searchParams.toString()}`;
}

/** Existing catalogue course links may supply a title; preserve them without claiming enrolment. */
export function courseEnquiryPrefill(params:URLSearchParams):{message:string;summary:string;subject:string} {
  const supplied=(params.get('course')||'').replace(/\s+/g,' ').trim().slice(0,240);
  const academy=knownPakistanAcademyCourse(supplied);
  const qs=knownQSCourse(supplied);
  const course=academy?academyCourseTitle(academy):qs?qsCourseTitle(qs):supplied;
  const area=find(STUDY_AREAS,params.get('area'));
  const mode=find(STUDY_MODES,params.get('mode'));
  const qualification=knownQualification(course);
  const level=find(STUDY_LEVELS,qualification?`level-${qualification.level}`:params.get('level'));
  const subject=params.get('subject')==='Course Enquiry'||course||area?'Course Enquiry':'';
  if(!course&&!area)return {message:'',summary:'',subject};
  const summary=course||area!.label;
  const lines=[`I would like to enquire about ${summary}.`];
  if(level&&level.id!=='unsure')lines.push(`My requested study level is ${level.label}.`);
  if(mode&&mode.id!=='undecided')lines.push(`My preferred study format is ${mode.label}.`);
  lines.push('Please confirm entry requirements, programme and centre approval where applicable, delivery, duration, fees and the next available intake.');
  return {message:lines.join('\n'),summary,subject};
}

/** The message service stores this subject as the requested programme, never as an enrolment. */
export function programmeSubject(summary:string,subject:string) {
  if(subject!=='Course Enquiry'||!summary||summary.length>180||summary!==summary.trim()||/[\p{Cc}\u2028\u2029]/u.test(summary))return subject;
  return 'Course interest - '+summary;
}
