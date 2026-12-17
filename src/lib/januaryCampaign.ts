/** January 2027 campaign; no personal information in routing or storage. */
export const CAMPAIGN_KEY='unipathway:jan-2027-campaign-shown';
export const CAMPAIGN_DURATION_MS=15000;
export const campaignContact={website:'unipathway.pk',email:'info@unipathway.pk',whatsapp:'03090737000',international:'923090737000',handle:'@unipathwayofficial'} as const;
export const campaignCourses=[
 {title:'IELTS preparation',detail:'Academic & General Training',area:'languages'},
 {title:'Years 9–12 STEM tuition',detail:'Maths, physics, chemistry, biology & computing',area:'tuition'},
 {title:'Technology certification preparation',detail:'Industry certification, AI, coding, cloud and database skills; confirm availability',area:'technology'},
 {title:'ACCA preparation',detail:'Professional accountancy exam support',area:'accounting'},
 {title:'UK qualification pathways · Levels 3–6',detail:'Separate future intake interest; qualification, centre and progression approvals required',area:'qualifications'},
] as const;
export const campaignTutorSubjects=['STEM tuition','IELTS','Accountancy','Business','Technology'] as const;
export const acquisitionMarkets=['pakistan','jhelum'] as const;
export const acquisitionChannels=['facebook','instagram','tiktok','google','youtube','whatsapp','flyer'] as const;
export type AcquisitionMarket=typeof acquisitionMarkets[number];
export type AcquisitionChannel=typeof acquisitionChannels[number];
export function acquisitionContext(params:URLSearchParams){
 const market=acquisitionMarkets.find(m=>m===params.get('market'));
 const mode=params.get('mode');
 const delivery:'online'|'centre'|undefined=market==='pakistan'&&mode==='online'?'online':market==='jhelum'&&(mode==='online'||mode==='centre')?mode:undefined;
 const channel=acquisitionChannels.find(c=>c===params.get('channel'));
 return market&&delivery?{market,delivery,channel}:null;
}
export function campaignEnquiryUrl(area?:string,market?:AcquisitionMarket,mode?:'online'|'centre',channel?:AcquisitionChannel){
 const params=new URLSearchParams({campaign:'jan2027',interest:'study',...(campaignCourses.some(c=>c.area===area)?{area:area!}:{})});
 const context=acquisitionContext(new URLSearchParams({market:market||'',mode:mode||'',channel:channel||''}));
 if(context){params.set('market',context.market);params.set('mode',context.delivery);if(context.channel)params.set('channel',context.channel);}
 return '/contact?'+params+'#contact-form';
}
export const acquisitionProgrammes=[
 {id:'tuition',area:'tuition',title:'Classes 9–12 tuition',benefits:['Matric, Intermediate, IGCSE and O/A Level preparation','Maths, sciences, English, computing and commerce','Ask about subject combinations, board and class timetable']},
 {id:'ielts',area:'languages',title:'IELTS preparation',benefits:['Academic and General Training preparation','Speaking practice, writing feedback and mock tests','Ask about a suitable class and your target band']},
 {id:'acca',area:'accounting',title:'ACCA preparation',benefits:['Professional accountancy exam preparation','Ask about the paper, tuition schedule and entry requirements','ACCA registration and examination fees are separate']},
 {id:'technology',area:'technology',title:'Technology and AI',benefits:['Microsoft, AWS and Cisco certification preparation','Explore AI, coding, cloud and database skills with tutor support','Confirm the launch phase, lab access and certification exam costs']},
] as const;
export type AcquisitionProgramme=typeof acquisitionProgrammes[number]['id'];
export function acquisitionLandingUrl(market:AcquisitionMarket,channel?:AcquisitionChannel,programme?:AcquisitionProgramme,mode?:'online'|'centre'){
 const selected=acquisitionProgrammes.find(p=>p.id===programme);
 const path=(market==='jhelum'?'/jhelum':'/online')+(selected?'/'+selected.id:'');
 const params=new URLSearchParams();
 if(channel&&acquisitionChannels.includes(channel))params.set('channel',channel);
 if(market==='jhelum'&&(mode==='online'||mode==='centre'))params.set('mode',mode);
 const query=params.toString();
 return query?path+'?'+query:path;
}
export const campaignRecruitmentUrl='/contact?campaign=jan2027&interest=recruitment#contact-form';
export function tutorEnquiryUrl(params:URLSearchParams){
 const channel=acquisitionChannels.find(c=>c===params.get('channel'));
 return channel?campaignRecruitmentUrl.replace('#contact-form','&channel='+channel+'#contact-form'):campaignRecruitmentUrl;
}
export function campaignPrefill(params:URLSearchParams){
 if(params.get('campaign')!=='jan2027')return null;
 if(params.get('interest')==='study'){
  const course=campaignCourses.find(c=>c.area===params.get('area'));
  const context=acquisitionContext(params);
  const format=context?.delivery==='online'?'Online across Pakistan':context?.delivery==='centre'?'In class in Jhelum':' ';
  const campaignNote=context?'\nCampaign interest: '+(context.market==='jhelum'?'Jhelum':'Pakistan-wide online')+(context.channel?' (advertised via '+context.channel+'; unverified source)':''):'';
  if(course?.area==='qualifications')return {kind:'study' as const,subject:'Course Enquiry',title:'Future qualification pathway interest',message:'I would like to register interest in a future UK qualification pathway. Please confirm the exact qualification level, awarding-body and centre approvals, published course offer, fees and university progression requirements. I understand this enquiry is not confirmation of a January start.\nPreferred format (Jhelum centre / online): '+format+campaignNote};
  return {kind:'study' as const,subject:'Course Enquiry',title:'Starting from January 2027',message:'I would like to enquire about courses starting from January 2027'+(course?' for '+course.title:'')+'.\nPreferred course: '+(course?.title||'')+'\nPreferred format (Jhelum centre / online): '+format+campaignNote+'\nPlease confirm course availability, approval where applicable, entry requirements, fees and timetable.'};
 }
 const source=acquisitionChannels.find(c=>c===params.get('channel'));
 if(params.get('interest')==='recruitment')return {kind:'recruitment' as const,subject:'Recruitment Enquiry',title:'Join the UniPathway team',message:'I am interested in joining UniPathway for January 2027.\nRole of interest (part-time tutor / full-time course coordinator / IQA): \nSubject or specialism: \nPreferred teaching format (online / Jhelum centre, where applicable): \nRelevant qualifications and experience (brief summary): \nPlease advise on the recruitment process.'+(source?'\nAdvertised via '+source+' (unverified source)':'')};
 return null;
}
export function campaignWhatsApp(kind:'study'|'recruitment'='study'){
 return 'https://wa.me/'+campaignContact.international+'?text='+encodeURIComponent(kind==='study'?'Hello UniPathway, I would like to enquire about courses starting from January 2027.':'Hello UniPathway, I would like to enquire about January 2027 recruitment.');
}

/** Only public delivery preferences travel through acquisition navigation. */
export function acquisitionDeliveryPreference(market:AcquisitionMarket,params:URLSearchParams):'online'|'centre' {
 return market==='jhelum'&&params.get('mode')!=='online'?'centre':'online';
}
export function acquisitionDeliverySearch(market:AcquisitionMarket,params:URLSearchParams,mode:'online'|'centre'){
 const next=new URLSearchParams(params);
 if(market==='jhelum')next.set('mode',mode);
 else next.delete('mode');
 return next;
}
export function acquisitionFeeGuideUrl(market:AcquisitionMarket,mode:'online'|'centre',programme?:AcquisitionProgramme,channel?:AcquisitionChannel){
 const local=market==='jhelum';
 const params=new URLSearchParams({market:local?'jhelum':'pakistan',mode:local?mode:'online'});
 if(acquisitionProgrammes.some(p=>p.id===programme))params.set('programme',programme!);
 if(channel&&acquisitionChannels.includes(channel))params.set('channel',channel);
 return '/fees?'+params.toString();
}
