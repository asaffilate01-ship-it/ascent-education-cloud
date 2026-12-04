import {acquisitionChannels,acquisitionContext,campaignEnquiryUrl,type AcquisitionMarket,type AcquisitionChannel} from './januaryCampaign';
import {feeProgrammes,feeProgramme,type FeeProgramme} from './januaryFees';
export const introductoryWindows=[{id:'flexible',label:'Flexible'},{id:'morning',label:'Morning (Pakistan time)'},{id:'afternoon',label:'Afternoon (Pakistan time)'},{id:'evening',label:'Evening (Pakistan time)'}] as const;
export type IntroductoryKind='trial'|'visit';
export type IntroductoryWindow=typeof introductoryWindows[number]['id'];
export function introductoryEnquiryUrl(kind:IntroductoryKind,programme:FeeProgramme,market:AcquisitionMarket,mode:'online'|'centre',window:IntroductoryWindow,channel?:AcquisitionChannel){
 const area=feeProgrammes.find(p=>p.id===programme)?.area;
 const local=kind==='visit'||market==='jhelum'||mode==='centre';
 const delivery=kind==='visit'?'centre':mode;
 const url=new URL(campaignEnquiryUrl(area,local?'jhelum':'pakistan',delivery,channel),'https://unipathway.pk');
 url.searchParams.set('intro',kind);
 url.searchParams.set('window',introductoryWindows.find(w=>w.id===window)?.id||'flexible');
 return url.pathname+url.search+url.hash;
}
export function introductoryPrefill(params:URLSearchParams){
 if(params.get('campaign')!=='jan2027'||params.get('interest')!=='study')return null;
 const kind=params.get('intro'),context=acquisitionContext(params);
 const programme=feeProgrammes.find(p=>p.area===params.get('area'));
 const window=introductoryWindows.find(w=>w.id===params.get('window'));
 if(!context||!programme||!window||(kind!=='trial'&&kind!=='visit')||(kind==='visit'&&(context.market!=='jhelum'||context.delivery!=='centre')))return null;
 const title=kind==='visit'?'Jhelum centre visit request':'Introductory lesson request';
 const note='\nRequest: '+title+'.\nProgramme: '+programme.label+'.\nPreferred time window: '+window.label+'.\n'+(kind==='trial'?'Please confirm whether a free introductory lesson is available.':'Please confirm whether a centre visit or open day is available.')+' No appointment or place has been booked.';
 return {title,note};
}
export function introductoryLandingUrl(kind:IntroductoryKind,programme?:FeeProgramme,market?:AcquisitionMarket,mode?:'online'|'centre',channel?:AcquisitionChannel){
 const p=new URLSearchParams();
 const selected=feeProgramme(programme);
 if(selected)p.set('programme',selected);
 if(kind==='trial'&&market==='jhelum')p.set('market','jhelum');
 if(kind==='trial'&&(mode==='online'||mode==='centre'))p.set('mode',mode);
 if(channel&&acquisitionChannels.includes(channel))p.set('channel',channel);
 return (kind==='visit'?'/jhelum/open-day':'/free-trial')+(p.toString()?'?'+p.toString():'');
}
