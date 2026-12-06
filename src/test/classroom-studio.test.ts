import {describe,it,expect} from 'vitest';
import {readFileSync} from 'node:fs';
import {studioActions,studioRole,studioRoles,verifyStudioSessions,studioClassPath,studioVisibleSessions} from '@/lib/classroomStudio';
const session={id:'class-a',tenant_id:'centre-a',title:'Speaking practice',module_id:'module-a',starts_at:'2026-12-01T09:00:00Z',ends_at:'2026-12-01T10:00:00Z',delivery_mode:'hybrid' as const,room_name:'Jhelum Room 1',status:'scheduled'};
describe('connected classroom studio',()=>{
 it('requires a verified active classroom role and limits management links',()=>{
  expect(studioRole({role:'student',roles:['lecturer']})).toBeNull();
  expect(studioRole({role:'finance_officer',roles:['finance_officer']})).toBeNull();
  expect(studioActions('student',true).some(a=>a.to.startsWith('/lecturer'))).toBe(false);
  expect(studioActions('superadmin',false).every(a=>a.to.startsWith('/landlord'))).toBe(true);
  expect(studioActions('lecturer',false)).toEqual([]);
 });
 it('checks every connected destination against actual routes',()=>{
  const app=readFileSync('src/App.tsx','utf8');
  const routes=new Set([...app.matchAll(/<Route\s+path="([^"]+)"/g)].map(m=>m[1]));
  for(const role of studioRoles)for(const a of [...studioActions(role,true),...studioActions(role,false)])expect(routes.has(a.to),role+' '+a.to).toBe(true);
  expect(routes.has('/classroom/studio')).toBe(true);
 });
 it('rejects invalid or cross-centre rows and preserves class context',()=>{
  expect(verifyStudioSessions([session],'centre-a')).toEqual([session]);
  expect(()=>verifyStudioSessions([session,{...session,id:'b',tenant_id:'centre-b'}],'centre-a')).toThrow();
  expect(()=>verifyStudioSessions([session,session],'centre-a')).toThrow();
  expect(()=>verifyStudioSessions([{...session,starts_at:'2026-12-01T09:00:00'}],'centre-a')).toThrow();
  expect(studioClassPath('student',session)).toBe('/student/classroom?session=class-a&module=module-a');
  expect(studioClassPath('centre_director',session)).toBe('/lecturer/classroom?session=class-a&module=module-a');
  expect(studioVisibleSessions([session],'online',Date.parse('2026-12-01T08:00:00Z'))).toEqual([]);
  expect(studioVisibleSessions([session],'hybrid',Date.parse('2026-12-01T08:00:00Z'))).toEqual([session]);
 });
 it('reads the tenant identity needed by class journey verification',()=>{
  expect(readFileSync('src/components/classroom/ClassJourney.tsx','utf8')).toContain("select('id,tenant_id,title,module_id,starts_at')");
 });
});
