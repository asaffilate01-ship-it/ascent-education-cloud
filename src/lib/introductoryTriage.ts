import {feeProgrammes} from './januaryFees';
import {introductoryWindows} from './introductoryLearning';
import {acquisitionChannels} from './januaryCampaign';

type IntroLead={id:string;tenant_id:string|null;source:string|null;notes:string|null;stage:string;student_name:string;counsellor:string|null;created_at:string};
export type IntroPreferences={kind:'trial'|'visit';programme:string;delivery:'online'|'centre';market:'pakistan'|'jhelum';window:string;channel:string|null;preferredDate?:string};
const header=/^Subject: Course Enquiry\n\n(?:Applicant message: )?/;
const marker='I would like to enquire about courses starting from January 2027';
/** These fields are applicant-editable hints, not authenticated campaign attribution or appointment records. */
export function parseIntroLead(lead:Pick<IntroLead,'source'|'notes'>):IntroPreferences|null{
 if(lead.source?.toLowerCase()!=='contact_form'||!lead.notes||lead.notes.length>6000)return null;
 const notes=lead.notes.replace(/\r\n/g,'\n');
 if(!header.test(notes))return null;
 const lines=notes.replace(header,'').split('\n');
 if(!lines[0]?.startsWith(marker))return null;
 const field=(prefix:string)=>{const values=lines.filter(line=>line.startsWith(prefix));return values.length===1?values[0].slice(prefix.length).trim():null;};
 const request=field('Request: ');
 const kind=request==='Introductory lesson request.'?'trial':request==='Jhelum centre visit request.'?'visit':null;
 const programme=feeProgrammes.find(p=>p.label+'.'===field('Programme: '));
 const window=introductoryWindows.find(w=>w.label+'.'===field('Preferred time window: '));
 const format=field('Preferred format (Jhelum centre / online): ');
 const delivery=format==='Online across Pakistan'?'online':format==='In class in Jhelum'?'centre':null;
 const campaign=field('Campaign interest: ');
 const markets=[{id:'pakistan',label:'Pakistan-wide online'},{id:'jhelum',label:'Jhelum'}] as const;
 const market=markets.find(m=>campaign===m.label||acquisitionChannels.some(c=>campaign===m.label+' (advertised via '+c+'; unverified source)'));
 const channel=market&&acquisitionChannels.find(c=>campaign===market.label+' (advertised via '+c+'; unverified source)');
 if(!kind||!programme||!window||!delivery||!market||(market.id==='pakistan'&&delivery!=='online')||(kind==='visit'&&(market.id!=='jhelum'||delivery!=='centre')))return null;
 const date=field('Preferred introductory date (Pakistan time): ')?.replace(/\.$/,'')||'';
 // Keep historical preferences readable; never treat a requested date as a booked slot.
 const instant=/^\d{4}-\d{2}-\d{2}$/.test(date)?new Date(date+'T00:00:00Z'):null;
 const preferredDate=instant&&Number.isFinite(instant.getTime())&&instant.toISOString().slice(0,10)===date?date:undefined;
 return {kind,programme:programme.label,delivery,market:market.id,window:window.label,channel:channel||null,...(preferredDate?{preferredDate}:{})};
}
export function introductoryTriage<T extends IntroLead>(applications:readonly T[],tenant:string){
 if(!tenant)return [];
 return applications.flatMap(application=>{
  if(application.tenant_id!==tenant||!['lead','contacted','qualified'].includes(application.stage))return [];
  const preferences=parseIntroLead(application);
  return preferences?[{application,preferences}]:[];
 }).sort((a,b)=>{
  const at=Date.parse(a.application.created_at),bt=Date.parse(b.application.created_at);
  return (Number.isFinite(at)?at:Number.MAX_SAFE_INTEGER)-(Number.isFinite(bt)?bt:Number.MAX_SAFE_INTEGER)||a.application.id.localeCompare(b.application.id);
 });
}
