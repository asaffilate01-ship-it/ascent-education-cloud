import {validateChoice,familySummary} from './schoolPlanner';
import {acquisitionChannels,acquisitionContext,campaignEnquiryUrl,type AcquisitionMarket,type AcquisitionChannel} from './januaryCampaign';
import {feeOptions,feeProgrammes,feeProgramme,type FeeProgramme} from './januaryFees';
import {normaliseConsultationDate} from './consultationRequest';
export const introductoryWindows=[{id:'flexible',label:'Flexible'},{id:'morning',label:'Morning (Pakistan time)'},{id:'afternoon',label:'Afternoon (Pakistan time)'},{id:'evening',label:'Evening (Pakistan time)'}] as const;
export type IntroductoryKind='trial'|'visit';
export type IntroductoryWindow=typeof introductoryWindows[number]['id'];
export function introductoryCourseOption(programme:FeeProgramme,optionId:unknown){
 return feeOptions[programme].find(option=>option.id===optionId);
}
export function introductoryEnquiryUrl(kind:IntroductoryKind,programme:FeeProgramme,market:AcquisitionMarket,mode:'online'|'centre',window:IntroductoryWindow,channel?:AcquisitionChannel,optionId?:string){
 const area=feeProgrammes.find(p=>p.id===programme)?.area;
 const local=kind==='visit'||market==='jhelum'||mode==='centre';
 const delivery=kind==='visit'?'centre':mode;
 const url=new URL(campaignEnquiryUrl(area,local?'jhelum':'pakistan',delivery,channel),'https://unipathway.pk');
 url.searchParams.set('intro',kind);
 const course=kind==='trial'?introductoryCourseOption(programme,optionId):undefined;
 if(course)url.searchParams.set('intro_course',course.id);
 url.searchParams.set('window',introductoryWindows.find(w=>w.id===window)?.id||'flexible');
 return url.pathname+url.search+url.hash;
}
export function introductoryDatePreference(state:unknown,now=new Date()):string{
 const value=state&&typeof state==='object'&&!Array.isArray(state)?(state as Record<string,unknown>).introductoryDate:undefined;
 return normaliseConsultationDate(value,now);
}
export function introductoryPrefill(params:URLSearchParams,state?:unknown,now=new Date()){
 if(params.get('campaign')!=='jan2027'||params.get('interest')!=='study')return null;
 const rawKind=params.get('intro'),context=acquisitionContext(params);
 const kind:IntroductoryKind|null=rawKind==='trial'||rawKind==='visit'?rawKind:null;
 const programme=feeProgrammes.find(p=>p.area===params.get('area'));
 const window=introductoryWindows.find(w=>w.id===params.get('window'));
 if(!context||!programme||!window||!kind||(kind==='visit'&&(context.market!=='jhelum'||context.delivery!=='centre')))return null;
 const title=kind==='visit'?'Jhelum centre visit request':'Introductory lesson request';
 const preferredDate=introductoryDatePreference(state,now);
 const course=kind==='trial'?introductoryCourseOption(programme.id,params.get('intro_course')):undefined;
 const family=course&&programme.id==='tuition'?validateChoice((state as {family?:unknown})?.family,course.id):undefined;
 const note='\nRequest: '+title+'.\nProgramme: '+programme.label+'.\n'+(course?'Course interest: '+course.label+'.\n':'')+'Preferred time window: '+window.label+'.\n'+(preferredDate?'Preferred introductory date (Pakistan time): '+preferredDate+'.\n':'')+(kind==='trial'?'Please confirm whether a free introductory lesson is available.':'Please confirm whether a centre visit or open day is available.')+' No appointment or place has been booked.';
 return {title,note:note+(family?'\nTuition preferences · '+familySummary(family,context.delivery==='centre'?'centre':'online'):''),...(family?{family}:{}),kind,preferredDate,window:window.id,...(course?{courseId:course.id}:{})};
}
export function introductoryLandingUrl(kind:IntroductoryKind,programme?:FeeProgramme,market?:AcquisitionMarket,mode?:'online'|'centre',channel?:AcquisitionChannel,optionId?:string){
 const p=new URLSearchParams();
 const selected=feeProgramme(programme);
 if(selected)p.set('programme',selected);
 const course=kind==='trial'&&selected?introductoryCourseOption(selected,optionId):undefined;
 if(course)p.set('intro_course',course.id);
 if(kind==='trial'&&market==='jhelum')p.set('market','jhelum');
 if(kind==='trial'&&(mode==='online'||mode==='centre'))p.set('mode',mode);
 if(channel&&acquisitionChannels.includes(channel))p.set('channel',channel);
 return (kind==='visit'?'/jhelum/open-day':'/free-trial')+(p.toString()?'?'+p.toString():'');
}

/** Only public programme/course/delivery context is placed in shareable links.
 * Date and time preferences are held in the current browser history entry,
 * not persisted to localStorage or added to the landing page URL.
 */
export type IntroductoryDraft={introductoryWindow:IntroductoryWindow;introductoryDate:string};
export function introductoryDraft(state:unknown):IntroductoryDraft {
 const value=state&&typeof state==='object'&&!Array.isArray(state)?state as Record<string,unknown>:{};
 const window=introductoryWindows.find(w=>w.id===value.introductoryWindow)?.id||'flexible';
 const raw=value.introductoryDate;
 let date='';
 if(typeof raw==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(raw)){
  const instant=new Date(raw+'T00:00:00Z');
  if(Number.isFinite(instant.getTime())&&instant.toISOString().slice(0,10)===raw)date=raw;
 }
 // Keep a previously valid calendar date visible if it has passed, so it can be corrected.
 return {introductoryWindow:window,introductoryDate:date};
}
