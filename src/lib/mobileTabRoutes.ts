/** Route helpers for public and authenticated mobile/tabbed navigation. */
const courseRoots=['schools','find-a-course','study','prospectus','education-centre','scholarships','school-partners','university-progression','tech-academy','finance-academy','trading-academy','quantity-surveying','beauty-aesthetics','creative-crafts','qualifications','funded-courses','german-preparation','careers','jobs','study-with-us','teach-with-us','student-support','courses','tuition','employer-learning','workforce-development','ielts-preparation','pakistan','online','jhelum','fees','free-trial'];
const abroadRoots=['international-study','europe','pathways','germany','uk','usa','canada','australia','consultation'];
const publicRoots=new Set([...courseRoots,...abroadRoots,'about','contact','blog','privacy','terms','cookies','disclaimer','login','register','forgot-password','reset-password','apply','verify']);
const clean=(p:string)=>p.replace(/\/+$/,'')||'/';
const root=(p:string)=>clean(p).split('/')[1]||'';
const tenantPublic=(p:string)=>/^\/tenant\/[a-z0-9-]+(?:\/(?:courses|about|contact|germany|uk|pathways|apply)(?:\/[^/]+)?)?$/.test(clean(p));
export const isPublicMobilePath=(path:string)=>clean(path)==='/'||publicRoots.has(root(path))||tenantPublic(path)||clean(path)==='/wellbeing/anonymous';

export const isMobileTabActive=(target:string,current:string):boolean=>{
 target=clean(target);current=clean(current);
 if(target==='/')return current==='/'||/^\/tenant\/[^/]+$/.test(current);
 if(target==='/study')return courseRoots.includes(root(current))||/^\/tenant\/[^/]+\/courses(?:\/|$)/.test(current);
 if(target==='/pathways'||target==='/international-study')return abroadRoots.includes(root(current))||/^\/tenant\/[^/]+\/(?:pathways|uk|germany)(?:\/|$)/.test(current);
 if(target==='/apply')return root(current)==='apply'||/^\/tenant\/[^/]+\/apply(?:\/|$)/.test(current);
 if(target==='/login')return ['login','register','forgot-password','reset-password'].includes(root(current));
 if(target==='/contact')return /^\/tenant\/[^/]+\/contact(?:\/|$)/.test(current)||current==='/contact';
 return current===target||current.startsWith(target+'/');
};

// Exact tab destinations win; aliases express the current task, not access rights.
// Never highlight a role home merely because every page shares its URL prefix.
const aliases:Record<string,Record<string,readonly string[]>>={
 student:{
  '/student/courses':['/student/module','/student/lessons','/student/forums','/student/library','/student/study-tools','/student/stemcoach','/student/materials','/student/lesson-archive','/student/learning-plan','/student/labs','/student/managed-labs','/student/ielts','/student/classroom','/classroom/studio','/classroom/teaching','/classroom/whiteboard','/classroom/discussion','/student/timeline','/student/attendance','/student/downloads','/student/microsoft','/student/trading-lab','/student/quantity-surveying-lab','/labs/tech','/labs/language'],
  '/student/assignments':['/student/quizzes'],
  '/student/grades':['/student/gradebook','/student/appeals'],
  '/student/wellbeing':['/student/support','/student/family-sharing'],
 },
 lecturer:{
  '/lecturer/teaching':['/lecturer/module','/lecturer/lessons','/lecturer/forums','/lecturer/materials','/lecturer/course-content','/lecturer/learning-plans','/lecturer/assessments','/lecturer/marking','/lecturer/gradebook','/lecturer/quizzes','/lecturer/lesson-archive','/lecturer/labs','/lecturer/managed-labs','/lecturer/ielts','/labs/teach','/labs/tech','/labs/language'],
  '/lecturer/classroom':['/classroom/media','/classroom/studio','/lecturer/class-scheduler','/lecturer/class-release','/lecturer/whiteboards','/classroom/teaching','/classroom/whiteboard','/classroom/discussion'],
  '/lecturer/students':['/lecturer/attendance','/lecturer/attendance-corrections','/lecturer/report-cards','/lecturer/guardian-support'],
  '/messaging':['/lecturer/messages'],
 },
 agent:{'/agent':['/agent/leads','/agent/applications'],'/agent/network':['/agent/onboarding','/agent/subagents'],'/agent/financials':['/agent/commissions','/agent/statement']},
 parent_guardian:{'/parent/progress':['/parent/learning','/parent/attendance','/parent/schedule']},
 centre_director:{
  '/director/staff':['/director/staff-access'],
  '/director/finance':['/director/agent-commission-review'],
  '/director/admissions':['/director/agent-referrals','/director/agents','/director/agent-governance','/director/allocations','/director/guardian-support','/director/application-support','/director/workforce-projects'],
  '/director/programmes':['/classroom/media','/director/ielts','/director/course-content','/director/specifications','/director/syllabuses','/director/tuition-academy','/director/tuition-progress','/director/assessment-management','/director/assessment-appeals','/director/schedule','/lecturer/class-scheduler','/classroom/studio','/classroom/host'],
 },
 programme_leader:{
  '/programme/modules':['/programme/ielts','/lecturer/ielts','/programme/course-content','/programme/syllabuses','/programme/tuition-academy','/programme/assessments','/programme/appeals','/programme/moderation'],
  '/programme/schedule':['/classroom/media','/lecturer/class-scheduler','/classroom/studio','/classroom/host','/lecturer/classroom'],
 },
 exams_officer:{'/exams/session-plans':['/exams/ielts','/exams/schedule']},
 finance_officer:{'/finance/invoices':['/finance/payments','/finance/commissions','/finance/agent-referrals','/finance/agent-statements','/finance/instalments','/finance/funding']},
 admissions_admin:{'/admissions/applications':['/admissions/agent-referrals','/admissions/documents','/admissions/eligibility','/admissions/guardian-support','/admissions/application-support','/admissions/workforce-projects'],'/admissions/offers':['/admissions/allocations']},
 iqa_officer:{'/qa/assessment-approval':['/qa/sampling','/qa/moderation','/qa/appeals']},
 assessor:{'/assessor':['/assessor/queue']},
};
export function activeDashboardTab(role:string,paths:readonly string[],current:string):string|undefined{
 current=clean(current);
 const exact=paths.find(p=>clean(p)===current);
 if(exact)return exact;
 const matches=(p:string)=>current===p||current.startsWith(p+'/');
 const nested=paths.filter(p=>p.split('/').filter(Boolean).length>1&&matches(clean(p))).sort((a,b)=>b.length-a.length)[0];
 if(nested)return nested;
 const allowed=aliases[role]||{};
 return paths.find(p=>allowed[p]?.some(matches));
}

/** Highlight a known role-scoped service when it is outside the daily tabs.
 * Exact/nested task aliases retain precedence. This is navigation context,
 * never a permission check, and unknown or foreign routes are not selected. */
export function activeWorkspaceTab(role:string,paths:readonly string[],current:string,servicePaths:readonly string[]){
 const active=activeDashboardTab(role,paths,current);
 if(active)return active;
 const target=clean(current);
 if(!isPublicMobilePath(target)&&paths.includes('/workspace')&&servicePaths.some(path=>clean(path)===target))return '/workspace';
 return undefined;
}
