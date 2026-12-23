import {describe,it,expect} from 'vitest';
import {readFileSync} from 'node:fs';
import {teachingSchools} from '@/lib/schoolRoutes';
import {catalogueCoverage} from '@/lib/catalogueCoverage';
import {planningWorkshop} from '@/lib/learning/planningWorkshop';
import {phases} from '@/components/progression/LaunchWork';

const seed=readFileSync('drizzle/migrations/0067_school_private_draft_outlines.sql','utf8');
const outlines=[...seed.matchAll(/\('(UP-SCH-[A-Z0-9-]+)',.*?,array\[(.*?)\]\)/g)];
describe('school operations',()=>{
 it('offers a private preparation prompt for each of the 221 planned modules',()=>{
  expect(outlines).toHaveLength(41);
  let count=0;
  for(const [,code,list] of outlines){
   const modules=[...list.matchAll(/'((?:[^']|'')*)'/g)];
   const slots=new Set();
   modules.forEach(([,title],index)=>{
    const plan=planningWorkshop(code,code+'-'+String(index+1).padStart(2,'0'),title);
    expect(plan?.body).toContain(title);
    slots.add(plan?.slot);
    count++;
   });
   expect(slots.size).toBe(modules.length);
  }
  expect(count).toBe(221);
  expect(planningWorkshop('UP-SCH-BUSINESS','UP-SCH-TRAVEL-01','Test')).toBeNull();
 });
 it('connects each programme to a single school and never infers local delivery',()=>{
  const schools=teachingSchools.map(s=>({id:s.slug,code:s.slug,active:false,tenant_id:'a'}));
  const programmes=[...outlines.map(r=>r[1]),'UP-L4-COM','UP-L5-COM','UP-L4-BUS','UP-L5-BUS','UP-L3-ACC'].map(code=>({id:code,tenant_id:'a',course_number:code}));
  const courses=programmes.map(p=>({id:p.id,tenant_id:'a',external_code:p.id,approval_status:'draft',active:false,school_id:p.id.startsWith('UP-SCH-')?p.id.split('-')[2].toLowerCase():p.id.endsWith('COM')?'technology':p.id.endsWith('BUS')?'business':'finance'}));
  const data=catalogueCoverage('a',schools,courses,programmes)!;
  expect(data.rows).toHaveLength(12);
  expect(data.rows.reduce((n,r)=>n+r.matched,0)).toBe(46);
  const local=courses.filter(c=>/^UP-SCH-[A-Z]+$/.test(c.id));
  expect(catalogueCoverage('a',schools,local,[])?.rows.every(r=>r.missing.length===1&&!r.active)).toBe(true);
  expect(catalogueCoverage('b',schools,courses,programmes)).toBeNull();
  expect(catalogueCoverage('a',schools,[...courses,{...courses[0],id:'second'}],programmes)).toBeNull();
  expect(catalogueCoverage('a',schools,[{...courses[0],school_id:'unknown'}],programmes)).toBeNull();
 });
 it('routes all workstreams to defined work areas',()=>{
  const routes=readFileSync('src/App.tsx','utf8');
  const tasks=phases.flatMap(([,rows])=>rows);
  expect(phases).toHaveLength(12);
  expect(new Set(tasks.map(([name])=>name)).size).toBe(28);
  expect(new Set(tasks.flatMap(([, ,keys])=>keys.split(' '))).size).toBe(42);
  for(const [,path] of tasks)expect(routes.includes('path="'+path+'"'),path).toBe(true);
 });
});
