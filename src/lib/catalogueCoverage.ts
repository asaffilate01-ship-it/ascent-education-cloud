import {programmeSchool, teachingSchools} from './schoolRoutes';
type School = {id:string;tenant_id:string;code:string;active:boolean};
type Course = {id:string;tenant_id:string;school_id:string|null;external_code:string|null;approval_status:string;active:boolean};
type Programme = {id:string;tenant_id:string;course_number:string|null};
export function catalogueCoverage(tenant:string, schools:School[], courses:Course[], programmes:Programme[]) {
  const unique=(keys:(string|null)[])=>keys.every(Boolean)&&new Set(keys).size===keys.length;
  if(!tenant||[...schools,...courses,...programmes].some(r=>!r.id||r.tenant_id!==tenant)
    ||!unique(schools.map(s=>s.id))||!unique(schools.map(s=>s.code))
    ||!unique(courses.map(c=>c.id))||!unique(programmes.map(p=>p.id)))return null;
  const linked=(c:Course)=>c.external_code && programmeSchool(c.external_code);
  const planned=courses.filter(c=>linked(c));
  const local=programmes.filter(p=>programmeSchool(p.course_number));
  if(!unique(planned.map(c=>c.external_code))||!unique(local.map(p=>p.course_number))
    ||planned.some(c=>!schools.some(s=>s.id===c.school_id&&s.code===programmeSchool(c.external_code)?.slug)))return null;
  const rows=teachingSchools.map(s=>{
    const school=schools.find(row=>row.code===s.slug);
    const entries=planned.filter(c=>school && c.school_id===school.id);
    const lessons=local.filter(p=>programmeSchool(p.course_number)===s);
    const matches=entries.filter(c=>lessons.some(p=>p.course_number===c.external_code));
    return {school:s,registered:!!school,active:school?.active===true,
      courses:entries.length,matched:matches.length,unmapped:lessons.length-matches.length,
      missing:entries.filter(c=>!matches.includes(c)).map(c=>c.external_code),
      drafts:entries.filter(c=>!c.active&&c.approval_status==='draft').length};
  });
  return {rows,otherCourses:courses.length-planned.length,otherProgrammes:programmes.length-local.length};
}
