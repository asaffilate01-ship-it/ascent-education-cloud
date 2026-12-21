import {describe,it,expect} from 'vitest';
import {launchWorkspaceLinks} from './launchWorkspaceLinks';
import {launchWorkstreams} from './launchWorkstreams';

describe('launch workspace navigation',()=>{
 it('limits the directory to the two verified leadership roles',()=>{
  for(const role of [undefined,null,'lecturer','hr_officer','programme_leader','admissions_admin','student','parent_guardian','marketing_officer','SUPERADMIN']){
   for(const stream of launchWorkstreams)expect(launchWorkspaceLinks(stream.id,role)).toEqual([]);
  }
 });
 it('links the director to existing centre evidence, recruitment and January desks',()=>{
  const campus=launchWorkspaceLinks('campus','centre_director').map(x=>x.path);
  expect(campus).toEqual(['/director/compliance','/director/education-partnerships','/office/recruitment-evidence','/director/classroom-devices']);
  expect(launchWorkspaceLinks('acceptance','centre_director').map(x=>x.path)).toEqual(['/admissions/trial-requests','/case-files']);
 });
 it('does not send a platform owner to director-only recruitment, cases or January requests',()=>{
  const paths=launchWorkstreams.flatMap(s=>launchWorkspaceLinks(s.id,'superadmin').map(x=>x.path));
  expect(paths).toContain('/landlord/january');
  expect(paths).toContain('/landlord/compliance');
  for(const prohibited of ['/office/recruitment-evidence','/director/classroom-devices','/admissions/trial-requests','/case-files','/director/managed-labs'])expect(paths).not.toContain(prohibited);
 });
 it('returns internal links only and no duplicate links within a workstream',()=>{
  for(const role of ['superadmin','centre_director']){
   for(const stream of launchWorkstreams){
    const paths=launchWorkspaceLinks(stream.id,role).map(x=>x.path);
    expect(new Set(paths).size).toBe(paths.length);
    expect(paths.every(path=>/^\/[a-z][a-z\/-]+$/.test(path))).toBe(true);
   }
  }
  expect(launchWorkspaceLinks('unrecognised','superadmin')).toEqual([]);
 });
});
