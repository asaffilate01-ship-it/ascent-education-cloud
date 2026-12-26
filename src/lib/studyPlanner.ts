import {feeOptions,type FeeProgramme} from './januaryFees';
import {PAKISTAN_ACADEMY_PROGRAMMES} from './pakistanTradingAcademy';
import {tradingRate} from './courseCampaigns';

export type StudyItem={
 title:string;to:string;programme?:FeeProgramme;option?:string;tradingId?:string;
 schools?:string[];schedule?:string;description:string;
};
export const studyKey=(c:StudyItem)=>[c.to.replace('/travel/courses','/aviation/courses'),c.title].join('|');
export function studyRates(c:StudyItem){
 const band=c.programme && feeOptions[c.programme].find(x=>x.id===c.option);
 if(band)return band;
 if(c.tradingId){
  const online=tradingRate(c.tradingId,'online'),centre=tradingRate(c.tradingId,'centre');
  if(online && centre)return {online,centre,unit:'course'};
 }
 return null;
}
export function budget(amount:number,parts:number){
 if(!Number.isSafeInteger(amount)||amount<1||!Number.isInteger(parts)||parts<1||parts>12||parts>amount)throw Error('Invalid budget');
 return Array.from({length:parts},(_,i)=>Math.floor(amount/parts)+(i<amount%parts?1:0));
}
export function restoreChoices(value:string|null,items:StudyItem[]){
 try{
  const data:unknown=JSON.parse(value||'[]');
  const keys=new Set(items.map(studyKey));
  if(Array.isArray(data))return [...new Set(data.filter((id):id is string=>typeof id==='string'&&keys.has(id)))].slice(0,3);
 }catch{ /* Browser storage is optional. */ }
 return [];
}
const progression:Record<string,string>={
 technology:'Build a small portfolio project and ask about junior IT or software placements.',
 tuition:'Review your board syllabus and check subject requirements for the next class.',
 languages:'Check the language score required by your chosen university or employer.',
 finance:'Check exemptions and the next paper with the awarding body. Explore bookkeeping and accounts support roles.',
 aviation:'Explore ground operations and passenger service roles. Confirm licensing and airport access separately.',
 travel:'Explore travel agency operations and reservations. Ask which systems are available for practice.',
 markets:'Use a simulation journal to explore market research and risk roles. No live investment is involved.',
 hospitality:'Explore reception, guest relations and food service placements.',
 creative:'Build a portfolio of finished designs and record materials and costs.',
 beauty:'Ask about supervised practical hours, hygiene and client care before salon work.',
 health:'Check workplace requirements, supervision and eligibility for care support roles.',
 construction:'Build a measurement and estimating sample for a trainee quantity surveying application.',
 business:'Prepare a business case to explore administration, enterprise or marketing roles.',
};
export function practiceGuide(c:StudyItem){
 const school=c.to.includes('/travel/courses')?'travel':c.schools?.[0];
 const next=progression[school||'']||'Ask admissions which progression routes and entry criteria apply.';
 const trading=PAKISTAN_ACADEMY_PROGRAMMES.find(p=>p.id===c.tradingId);
 if(trading)return {next,steps:trading.themes.map(t=>'Practise in a simulator and record your reasoning — '+t)};
 if(c.programme==='ielts')return {next,steps:['Take a timed sample and set a target band.','Listen for detail and check spelling.','Practise scanning and timed reading.','Plan a Task 1 response for your test type.','Write and revise a Task 2 argument.','Record a speaking practice and review fluency.','Sit a timed practice test.','Review mistakes and plan final revision.']};
 if(c.programme==='technology')return {next,steps:['Check prerequisites and set up a safe practice environment for '+c.title+'.','Identify core concepts. '+c.description,'Repeat a worked example and explain each step.','Try a new example without the instructions.','Plan a small project with a measurable outcome.','Build a first version and keep a work log.','Test edge cases and revise the project.','Demonstrate the result and document its limits.']};
 if(c.programme==='acca')return {next,steps:['Choose a paper and check its current syllabus.','Assess your starting knowledge.','Work through the first syllabus area.','Practise short questions.','Build a second topic summary.','Complete a mixed progress check.','Explain a worked case.','Review common mistakes.','Practise under time pressure.','Complete a mock paper.','Revisit weaker areas.','Repeat the mock and compare scores.']};
 if(c.programme==='tuition')return {next,steps:['Match two subjects to your board and identify gaps.','Practise a weak topic in each subject.','Complete timed past-paper questions.','Review corrections and set next month’s targets.']};
 return {next,steps:[]};
}
