import {describe,expect,it} from 'vitest';
import {readFileSync} from 'node:fs';
import {auditDemoNavigation,repositoryDemoNavigation} from '../../scripts/audit-demo-navigation.mjs';
import {KNOWN_UNIPATHWAY_ROLES} from '@/lib/roleMembership';

const source=()=>{
 const read=(p:string)=>readFileSync(p,'utf8');
 return {app:read('src/App.tsx'),auth:read('src/contexts/AuthContext.tsx'),sidebar:read('src/components/layout/DashboardSidebar.tsx'),mobile:read('src/components/MobileBottomNav.tsx'),roleMembership:read('src/lib/roleMembership.ts')};
};
describe('hosted demo static navigation acceptance',()=>{
 it('matches every known role home, desktop sidebar and mobile destination against its declared route guard',()=>{
  const audit=repositoryDemoNavigation();
  expect(audit.issues).toEqual([]);
  expect(audit.roles.map(r=>r.role).sort()).toEqual([...KNOWN_UNIPATHWAY_ROLES].sort());
  expect(audit.desktopEntries).toBeGreaterThan(300);
  expect(audit.mobileEntries).toBeGreaterThanOrEqual(63);
  for(const role of audit.roles){
   expect(role.destinations.some(d=>d.path===role.home&&d.source.includes('home'))).toBe(true);
   expect(role.destinations.every(d=>d.sourceNavigation==='matched'&&d.hostedRead==='not verified'&&d.hostedWrite==='not verified')).toBe(true);
  }
 });
 it('detects active role exclusion without treating shared protected routes as superadmin-only',()=>{
  const files=source();
  expect(files.app).toContain("['office_admin','hr_officer','secretary']");
  files.app=files.app.replace("['office_admin','hr_officer','secretary']","['hr_officer','secretary']");
  const audit=auditDemoNavigation(files);
  expect(audit.issues).toEqual(expect.arrayContaining([expect.objectContaining({role:'office_admin',path:'/office',reason:'active role excluded by route guard'})]));
  expect(audit.issues.some(x=>x.path==='/communications')).toBe(false);
 });
 it('reports a missing destination and a duplicate route instead of silently guessing',()=>{
  const files=source();
  files.sidebar=files.sidebar.replace("path:'/office'","path:'/nonexistent-demo-destination'");
  expect(auditDemoNavigation(files).issues).toEqual(expect.arrayContaining([expect.objectContaining({path:'/nonexistent-demo-destination',reason:'missing route'})]));
  const duplicate=source();
  const route=duplicate.app.match(/<Route path="\/office" element=\{[^\n]+/);
  expect(route).not.toBeNull();
  duplicate.app=duplicate.app.replace(route![0],route![0]+'\n'+route![0]);
  expect(auditDemoNavigation(duplicate).issues).toEqual(expect.arrayContaining([expect.objectContaining({path:'/office',reason:'ambiguous route'})]));
 });
});
