import {describe,expect,it} from 'vitest';
import {moduleDeliveryRows,programmeDeliveryCoverage} from '@/lib/learning/moduleDeliveryInventory';
import type {ProgrammeRow,ModuleRow} from '@/lib/learning/courseContentCatalog';
const programmes:ProgrammeRow[]=['a','b','c'].map(id=>({id,tenant_id:'tenant',title:'Course '+id,level:'Level 4',awarding_body:'Independent',status:'active'}));
const modules:ModuleRow[]=[{id:'m1',tenant_id:'tenant',programme_id:'a',title:'First',lecturer_id:'teacher'},{id:'m2',tenant_id:'tenant',programme_id:'a',title:'Second',lecturer_id:null},{id:'m3',tenant_id:'tenant',programme_id:'b',title:'Third',lecturer_id:'teacher'}];
const actor={id:'director',tenantId:'tenant',role:'centre_director'};
const item=(id:string,module_id:string,status:string)=>({id,tenant_id:'tenant',module_id,status});
describe('programme delivery coverage',()=>{
 it('counts distinct modules with records, not the number of lessons, and preserves empty programmes',()=>{
  const rows=moduleDeliveryRows(programmes,modules,actor,[item('l1','m1','published'),item('l2','m1','published'),item('l3','m2','draft')],[item('r1','m1','published'),item('r2','m2','withdrawn')],[item('b1','m3','draft')],[],[]);
  const result=programmeDeliveryCoverage(programmes,rows);
  expect(result.map(({programme,modules,allocated,lessons,materials,briefs,withGaps})=>({id:programme.id,modules,allocated,lessons,materials,briefs,withGaps}))).toEqual([
   {id:'a',modules:2,allocated:1,lessons:1,materials:1,briefs:0,withGaps:2},
   {id:'b',modules:1,allocated:1,lessons:0,materials:0,briefs:0,withGaps:1},
   {id:'c',modules:0,allocated:0,lessons:0,materials:0,briefs:0,withGaps:0}
  ]);
 });
 it('rejects duplicate or mismatched scoped module rows',()=>{
  const rows=moduleDeliveryRows(programmes,modules,actor,[],[],[],[],[]);
  expect(()=>programmeDeliveryCoverage(programmes,[rows[0],rows[0]])).toThrow(/mismatch/);
  expect(()=>programmeDeliveryCoverage(programmes,[{...rows[0],module:{...rows[0].module,tenant_id:'foreign'}}])).toThrow(/mismatch/);
 });
});
