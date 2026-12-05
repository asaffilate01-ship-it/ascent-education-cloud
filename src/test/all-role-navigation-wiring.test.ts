import {describe,it,expect} from 'vitest';
import {readFileSync} from 'node:fs';
import {KNOWN_UNIPATHWAY_ROLES} from '@/lib/roleMembership';
import {verifyQueueRows,verifiedQueueScope} from '@/lib/dashboardQueueScope';
import {DASHBOARD_SHORTCUTS} from '@/lib/dashboardNavigation';
import {workspaceCatalog} from '@/lib/workspaceCatalog';
const source=(p:string)=>readFileSync(p,'utf8');
const app=source('src/App.tsx');
const guards=new Map([...app.matchAll(/const\s+(\w+)\s*=\s*\(\{\s*children\s*\}:\s*\{\s*children:\s*React\.ReactNode\s*\}\s*\)\s*=>\s*\(\s*<RoleGuard allowed=\{\[([^\]]+)\]\}/g)].map(m=>[m[1],[...m[2].matchAll(/['"]([^'"]+)['"]/g)].map(v=>v[1])]));
const routes=new Map([...app.matchAll(/<Route path="([^"]+)" element=\{([^\n]+?)\} \/>/g)].map(m=>[m[1],m[2]]));
function check(role:string,path:string){
 const element=routes.get(path);expect(element,role+' '+path+' missing').toBeDefined();
 const wrapper=element!.match(/^<(\w+)/)?.[1]||'';
 const inline=element!.match(/^<RoleGuard allowed=\{\[([^\]]+)\]\}/)?.[1];
 const allowed=inline?[...inline.matchAll(/['"]([^'"]+)['"]/g)].map(m=>m[1]):guards.get(wrapper);
 if(allowed)expect(allowed,role+' '+path+' role guard mismatch').toContain(role);
}
function checkNavigation(src:string,start:string,end:string){
 const body=src.slice(src.indexOf(start),src.indexOf(end,src.indexOf(start)));
 const roles=[...body.matchAll(/^\s{2}(\w+):\s*\[/gm)];
 expect(roles.map(m=>m[1]).sort()).toEqual([...KNOWN_UNIPATHWAY_ROLES].sort());
 for(let i=0;i<roles.length;i++){
  const item=roles[i],block=body.slice(item.index,roles[i+1]?.index??body.length);
  for(const link of block.matchAll(/path:\s*['"]([^'"]+)['"]/g))check(item[1],link[1]);
 }
}
describe('all-role route and permission wiring',()=>{
 it('matches explicit guards for sidebar and mobile links for all roles',()=>{
  expect(guards.get('LecturerR')).toContain('lecturer');
  expect(guards.get('Office')).toEqual(['office_admin','hr_officer','secretary']);
  checkNavigation(source('src/components/layout/DashboardSidebar.tsx'),'const NAV_CONFIG','const dailyPaths');
  checkNavigation(source('src/components/MobileBottomNav.tsx'),'export const BOTTOM_NAV','export { isMobileTabActive');
 });
 it('matches explicit guards for role shortcuts and curated workspace destinations',()=>{
  for(const [role,links] of Object.entries(DASHBOARD_SHORTCUTS))for(const [,path] of links)check(role,path);
  for(const [role,groups] of Object.entries(workspaceCatalog))for(const group of groups)for(const item of group.items)check(role,item.to);
 });
 it('denies dormant memberships and no-centre data queues',()=>{
  const user={id:'a',tenantId:'t',role:'lecturer' as const,roles:['lecturer' as const]};
  expect(verifiedQueueScope(user,['lecturer'])).toBe(true);
  expect(verifiedQueueScope({...user,roles:[]},['lecturer'])).toBe(false);
  expect(verifiedQueueScope({...user,tenantId:null},['lecturer'])).toBe(false);
  expect(verifiedQueueScope(user,['finance_officer'])).toBe(false);
 });
 it('fails closed on mixed-centre, duplicate and unassigned queue records',()=>{
  const rows=[{id:'a',tenant_id:'t',owner:'u'}];
  expect(verifyQueueRows(rows,'t')).toEqual(rows);
  expect(()=>verifyQueueRows([...rows,{id:'b',tenant_id:'other'}],'t')).toThrow();
  expect(()=>verifyQueueRows([...rows,...rows],'t')).toThrow();
  expect(()=>verifyQueueRows(rows,'t',()=>false)).toThrow();
  expect(()=>verifyQueueRows(null,'t')).toThrow();
 });
});
