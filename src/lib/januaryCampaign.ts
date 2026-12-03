/** January 2027 campaign; no personal information in routing or storage. */
export const CAMPAIGN_KEY='unipathway:jan-2027-campaign-shown';
export const CAMPAIGN_DURATION_MS=15000;
export const campaignContact={website:'unipathway.pk',email:'info@unipathway.pk',whatsapp:'03090737000',international:'923090737000',handle:'@unipathwayofficial'} as const;
export const campaignCourses=[
 {title:'IELTS preparation',detail:'Academic & General Training',area:'languages'},
 {title:'Years 9–12 STEM tuition',detail:'Maths, physics, chemistry, biology & computing',area:'tuition'},
 {title:'Technology certification preparation',detail:'Industry certification and practical skills',area:'technology'},
 {title:'ACCA preparation',detail:'Professional accountancy exam support',area:'accounting'},
 {title:'UK qualification pathways · Levels 3–6',detail:'Progression towards UK degree-level study',area:'qualifications'},
] as const;
export const campaignTutorSubjects=['STEM tuition','IELTS','Accountancy','Business','Technology'] as const;
export const campaignEnquiryUrl=(area?:string)=>'/contact?'+new URLSearchParams({campaign:'jan2027',interest:'study',...(campaignCourses.some(c=>c.area===area)?{area:area!}:{})})+'#contact-form';
export const campaignRecruitmentUrl='/contact?campaign=jan2027&interest=recruitment#contact-form';
export function campaignPrefill(params:URLSearchParams){
 if(params.get('campaign')!=='jan2027')return null;
 if(params.get('interest')==='study'){
  const course=campaignCourses.find(c=>c.area===params.get('area'));
  return {kind:'study' as const,subject:'Course Enquiry',title:'Starting from January 2027',message:'I would like to enquire about courses starting from January 2027'+(course?' for '+course.title:'')+'.\nPreferred course: '+(course?.title||'')+'\nPreferred format (Jhelum centre / online): \nPlease confirm course availability, approval where applicable, entry requirements, fees and timetable.'};
 }
 if(params.get('interest')==='recruitment')return {kind:'recruitment' as const,subject:'Recruitment Enquiry',title:'Join the UniPathway team',message:'I am interested in joining UniPathway for January 2027.\nRole of interest (part-time tutor / full-time course coordinator / IQA): \nSubject or specialism: \nPreferred teaching format (online / Jhelum centre, where applicable): \nRelevant qualifications and experience (brief summary): \nPlease advise on the recruitment process.'};
 return null;
}
export function campaignWhatsApp(kind:'study'|'recruitment'='study'){
 return 'https://wa.me/'+campaignContact.international+'?text='+encodeURIComponent(kind==='study'?'Hello UniPathway, I would like to enquire about courses starting from January 2027.':'Hello UniPathway, I would like to enquire about January 2027 recruitment.');
}
