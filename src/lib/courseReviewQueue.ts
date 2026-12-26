export const stages = ['curriculum','regulatory','academic','assessment','resources','safeguarding','commercial','final_publish'] as const;
type Course = {
  id:string; tenant_id:string; title:string; course_family:string; external_code:string|null;
  price_pkr:number|null; approval_status:string; active:boolean; delivery_modes:string[];
};
type Review = {
  id:string; tenant_id:string; course_id:string; review_stage:string; status:string;
  reviewed_at:string|null; reviewer_id:string|null;
};
export function reviewQueue(tenant:string,courses:Course[],reviews:Review[]) {
  const ids = new Set(courses.map(c=>c.id));
  if (!tenant || ids.size!==courses.length || courses.some(c=>!c.id || !c.title || c.tenant_id!==tenant ||
      !Array.isArray(c.delivery_modes)) || reviews.some(r=>r.tenant_id!==tenant || !ids.has(r.course_id)))
    throw Error('Cannot verify catalogue scope');
  return courses.map(course=>{
    const checks=stages.map(stage=>{
      const matches=reviews.filter(r=>r.course_id===course.id && r.review_stage===stage);
      const r=matches[0];
      const approved=matches.length===1 && r.status==='approved' && Boolean(r.reviewer_id) &&
        !!r.reviewed_at && Number.isFinite(Date.parse(r.reviewed_at)) && Date.parse(r.reviewed_at)<=Date.now();
      return {stage,approved,state:matches.length>1?'Conflicting reviews':approved?'Approved':
        r?.status==='approved'?'Check evidence':r?.status||'Pending'};
    });
    const priced=Number.isSafeInteger(course.price_pkr) && Number(course.price_pkr)>0;
    const gaps=checks.filter(c=>!c.approved).map(c=>c.stage);
    return {course,checks,gaps,priced};
  });
}
export type ReviewRow=ReturnType<typeof reviewQueue>[number];
export function feeDraft(row:ReviewRow,online:string,centre:string,unit:string) {
  const rate=(s:string)=>/^[1-9]\d{0,7}$/.test(s)?'PKR '+Number(s).toLocaleString('en-GB'):null;
  if(!rate(online)||!rate(centre)||!['course','month','paper','module'].includes(unit))return null;
  return {title:('Check fees · '+row.course.title).slice(0,105),
    detail:'Private proposal for catalogue '+row.course.id+'. Online '+rate(online)+', in class '+rate(centre)+' per '+unit+
    '. Confirm delivery modes, duration, cost basis, instalments, exam fees, exclusions and authorisation before publication. Outstanding review stages: '+(row.gaps.join(', ')||'recheck evidence')+'.'};
}
