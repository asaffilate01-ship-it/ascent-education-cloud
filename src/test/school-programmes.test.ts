import {it,expect} from 'vitest';
import {programmeSchool,teachingSchools,privateOutline} from '@/lib/schoolRoutes';
it('groups all twelve draft outlines and retains the five verified active programme codes',()=>{
  expect(teachingSchools).toHaveLength(12);
  for(const school of teachingSchools){
    const course_number='UP-SCH-'+school.slug.toUpperCase();
    expect(programmeSchool(course_number)).toEqual(school);
    expect(privateOutline({course_number,awarding_body:'UNIPATHWAY_DRAFT'})).toBe(true);
  }
  expect(programmeSchool('UP-SCH-AVIATION-AV-029')?.slug).toBe('aviation');
  for(const code of ['UP-L4-COM','UP-L5-COM','UP-L3-ACC','UP-L4-BUS','UP-L5-BUS'])expect(programmeSchool(code)).toBeDefined();
  expect(programmeSchool('UP-SCH-FAKE')).toBeUndefined();
  expect(programmeSchool('')).toBeUndefined();
  expect(privateOutline({course_number:'UP-L3-ACC',awarding_body:'IAB'})).toBe(false);
});
