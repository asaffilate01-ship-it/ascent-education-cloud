import {describe,it,expect,vi} from 'vitest';
import {verifyDeliveryCatalogue,moduleDeliveryRows,readDeliveryRows,readDeliveryBatches,deliveryTotals} from '@/lib/learning/moduleDeliveryInventory';
const actor={id:'teacher',tenantId:'centre-a',role:'lecturer'};
const programmes=[{id:'p',tenant_id:'centre-a',title:'Computing',level:'Level 4',awarding_body:'OTHM',status:'active'}];
const modules=[{id:'m1',tenant_id:'centre-a',programme_id:'p',title:'Programming',lecturer_id:'teacher'},{id:'m2',tenant_id:'centre-a',programme_id:'p',title:'Databases',lecturer_id:'teacher'}];
const record=(id:string,module_id='m1',status='published')=>({id,tenant_id:'centre-a',module_id,status});
const syllabuses=[{id:'s',tenant_id:'centre-a',module_id:'m1',course_delivery_status:'approved_for_tuition',authorisation_status:'unverified'}];
const objectives=[{id:'o',tenant_id:'centre-a',syllabus_id:'s',objective_code:'LO1'}];
const snapshot=()=>moduleDeliveryRows(programmes,modules,actor,[record('lesson'),record('draft','m2','draft')],[record('material')],[record('brief')],syllabuses,objectives);
const query=(rows:unknown[])=>()=>({order:()=>({range:async(from:number,to:number)=>({data:rows.slice(from,to+1),error:null})})});
describe('module delivery evidence',()=>{
 it('counts visible content without treating local tuition approval as external accreditation',()=>{
  const rows=snapshot(),first=rows.find(row=>row.module.id==='m1')!,second=rows.find(row=>row.module.id==='m2')!;
  expect(first).toMatchObject({lessons:{draft:0,published:1},materials:{draft:0,published:1},briefs:{draft:0,published:1},syllabuses:1,reviewedSyllabuses:1,objectives:1,gaps:[]});
  expect(second.lessons).toEqual({draft:1,published:0});
  expect(second.gaps).toContain('No published lessons visible');
  expect(deliveryTotals(rows)).toEqual({modules:2,lessons:1,materials:1,briefs:1,review:1,gaps:1});
 });
 it('rejects duplicated, foreign and unassigned catalogue records',()=>{
  expect(()=>verifyDeliveryCatalogue([...programmes,programmes[0]],modules,actor)).toThrow();
  expect(()=>verifyDeliveryCatalogue(programmes,[{...modules[0],tenant_id:'centre-b'}],actor)).toThrow();
  expect(()=>verifyDeliveryCatalogue(programmes,[{...modules[0],lecturer_id:'other'}],actor)).toThrow();
  expect(()=>verifyDeliveryCatalogue(programmes,[{...modules[0],programme_id:'missing'}],actor)).toThrow();
 });
 it('rejects invalid status, cross-module records and repeated objectives',()=>{
  expect(()=>moduleDeliveryRows(programmes,modules,actor,[record('a','m1','withdrawn')],[],[],[],[])).toThrow();
  expect(()=>moduleDeliveryRows(programmes,modules,actor,[],[record('a','other')],[],[],[])).toThrow();
  expect(()=>moduleDeliveryRows(programmes,modules,actor,[],[],[],syllabuses,[...objectives,{...objectives[0],id:'o2'}])).toThrow();
  expect(()=>moduleDeliveryRows(programmes,modules,actor,[],[],[],[],objectives)).toThrow();
  expect(()=>moduleDeliveryRows(programmes,modules,actor,[],[],[],[{...syllabuses[0],tenant_id:'other'}],[])).toThrow();
 });
 it('reads every page including an exact multiple and never exposes a partial result',async()=>{
  const rows=Array.from({length:751},(_,i)=>record(String(i)));
  expect(await readDeliveryRows(query(rows),()=>true)).toHaveLength(751);
  expect(await readDeliveryRows(query(rows.slice(0,500)),()=>true)).toHaveLength(500);
  let count=0;const interrupted=()=>({order:()=>({range:async()=>++count===1?{data:rows.slice(0,250),error:null}:{data:null,error:{message:'Unavailable'}}})});
  await expect(readDeliveryRows(interrupted,()=>true)).rejects.toThrow();
  await expect(readDeliveryRows(query(rows),()=>false)).rejects.toThrow();
  await expect(readDeliveryRows(query(Array.from({length:10001},(_,i)=>record(String(i)))),()=>true)).rejects.toThrow();
 });
 it('batches large module lists and removes repeated request references',async()=>{
  const ids=Array.from({length:101},(_,i)=>String(i));
  const make=vi.fn((group:string[])=>query(group.map(id=>record(id)))());
  expect(await readDeliveryBatches([...ids,ids[0]],make,()=>true)).toHaveLength(101);
  expect(make.mock.calls.map(call=>call[0].length)).toEqual([50,50,1]);
 });
});
