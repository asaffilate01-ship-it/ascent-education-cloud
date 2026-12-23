// Only these public identifiers may travel between admissions, teaching and careers.
export const schoolRoutes = [
  { slug: "finance", title: "School of Accounting & Finance", job: "accounting" },
  { slug: "aviation", title: "School of Aviation", job: "aviation" },
  { slug: "hospitality", title: "School of Hospitality", job: "hospitality" },
  { slug: "travel", title: "School of Travel & Tourism", job: "travel" },
  { slug: "beauty", title: "School of Beauty & Wellness", job: "beauty" },
  { slug: "health", title: "School of Health & Social Care", job: "care" },
  { slug: "business", title: "School of Business & Management", job: "business" },
  { slug: "technology", title: "School of Technology", job: "software" },
  { slug: "languages", title: "School of Languages", job: "language" },
  { slug: "tuition", title: "School of STEM & Academic Tuition", job: "tutor" },
  { slug: "construction", title: "School of Construction & Quantity Surveying", job: "surveying" },
  { slug: "creative", title: "School of Creative Arts", job: "design" },
  { slug: "markets", title: "Quantminster Academy · Financial Markets", job: "finance" },
] as const;
export const selectedSchool = (params: URLSearchParams) =>
  schoolRoutes.find(s => s.slug === params.get("school"));
export function schoolLink(path: string, params: URLSearchParams) {
  const school = selectedSchool(params);
  return school ? path + "?school=" + school.slug : path;
}

export const teachingSchools = schoolRoutes.filter(s=>s.slug!=='markets');
const existingCodes: Record<string,string> = {
  'UP-L3-ACC':'finance','UP-L4-BUS':'business','UP-L5-BUS':'business',
  'UP-L4-COM':'technology','UP-L5-COM':'technology',
  'UP-IELTS-ACADEMIC':'languages','UP-IELTS-GENERAL':'languages',
};
// Display grouping only. The LMS checks actual tenant and programme IDs.
export function programmeSchool(code:string|null|undefined) {
  if(!code)return undefined;
  const draft = /^UP-SCH-([A-Z]+)(?:-AV-\d{3})?$/.exec(code);
  const slug = draft ? draft[1].toLowerCase() : existingCodes[code];
  return teachingSchools.find(s=>s.slug===slug);
}
export const privateOutline=(p:{awarding_body:string;course_number?:string|null})=>
  p.awarding_body==='UNIPATHWAY_DRAFT'||!!p.course_number?.startsWith('UP-SCH-');

// Only carry a public school slug and a fixed enquiry type into the existing
// contact workflow. Applications, candidate profiles and CVs stay separate.
export function careersContact(params:URLSearchParams,kind:'employer'|'employment'){
 const school=selectedSchool(params);
 const query=new URLSearchParams({careers:kind});
 if(school) query.set('school',school.slug);
 return '/contact?'+query+'#contact-form';
}
export function careersPrefill(params:URLSearchParams){
 const kind=params.get('careers');
 const school=selectedSchool(params);
 const area=school?' for '+school.title:'';
 if(kind==='employer')return 'Employer partnership enquiry'+area+'. I would like to discuss work experience, internships or recruitment. Please advise on employer verification and supervision requirements.';
 if(kind==='employment')return 'Staff enquiry'+area+'. I would like to ask about non-teaching roles and the application process.';
 return '';
}
