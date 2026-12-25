import {test,expect} from '@playwright/test';
import {academicRecords,tenant} from './support/syntheticAcademicRecords';
import {dismissConsent} from './support/layoutEvidence';

test('director reviews a private lesson and a proposed time without creating a live record',async({context,page})=>{
 await context.route('**/*',r=>['127.0.0.1','localhost'].includes(new URL(r.request().url()).hostname)?r.continue():r.abort());
 const p={id:'p',tenant_id:tenant,course_number:'UP-L3-ACC',status:'active',awarding_body:'IAB',title:'Accounting',modules_count:1};
 const m={id:'m',tenant_id:tenant,programme_id:p.id,code:'ACC301',title:'Bookkeeping',status:'active',lecturer_id:null};
 const records=await academicRecords(context,'centre_director',{
  tenants:[{id:tenant,slug:'synthetic-centre',name:'Synthetic training centre',status:'active'}],
  programmes:[p],modules:[m],student_enrolments:[],
  scheduled_lectures:[{id:'slot',tenant_id:tenant,module_id:'other',lecturer_id:null,room:'MAIN20',is_active:true,
   day_of_week:1,effective_from:'2026-12-01',effective_until:null,start_time:'09:30',end_time:'11:00'}],
  unipathway_lessons:[],
  uni_teaching_review_queue:[{batch:'jan-2027-v1',tenant_id:tenant,programme_id:p.id,module_id:m.id,programme_code:p.course_number,module_code:m.code,module_title:m.title,
   lesson_sections:Array.from({length:5},(_,i)=>({label:'Step '+i,text:'Synthetic example '+i})),room:'MAIN20',capacity:20,proposed_on:'2027-01-04',start_time:'09:00:00',end_time:'10:30:00'}]
 });
 await page.goto('/director/programmes?school=finance');await dismissConsent(page);
 const panel=page.getByRole('region',{name:'Private teaching review'});
 await panel.getByText('Review lesson drafts').click();
 await panel.getByRole('button',{name:/1.*Possible clashes/}).click();
 await expect(panel.getByText('Review overlap · 1')).toBeVisible();
 await expect(panel.getByText('Room clash · 1')).toBeVisible();
 await expect(panel.getByText(/Tutor clash ·/)).toHaveCount(0);
 await panel.getByRole('button',{name:/0.*Private outlines/}).click();
 await expect(panel.getByText(/No matching drafts/)).toBeVisible();
 await panel.getByRole('button',{name:/1.*No tutor linked/}).click();
 await panel.getByText(/Bookkeeping · ACC301/).click();
 await expect(panel.getByText('Synthetic example 4')).toBeVisible();
 await panel.getByText(/Qualification title checks/).click();
 await expect(panel.getByText(/601\/9058\/9/)).toBeVisible();
 for(const width of [360,390,768,1440]){
  await page.setViewportSize({width,height:900});
  expect(await panel.evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(1);
 }
 await panel.getByRole('searchbox').fill('other');
 await expect(panel.getByText(/No matching drafts/)).toBeVisible();
 expect(records.requests.filter(r=>r.method!=='GET'&&r.method!=='OPTIONS'&&['uni_teaching_review_queue','scheduled_lectures','unipathway_lessons','programmes'].includes(r.name))).toHaveLength(0);
});

test('director separates room and tutor clashes across schools without exposing other drafts',async({context,page})=>{
 await context.route('**/*',r=>['127.0.0.1','localhost'].includes(new URL(r.request().url()).hostname)?r.continue():r.abort());
 const programmes=[
  {id:'p',course_number:'UP-L3-ACC',title:'Accounting',awarding_body:'IAB',modules_count:2},
  {id:'q',course_number:'UP-L4-BUS',title:'Business',awarding_body:'OTHM',modules_count:2},
 ].map(p=>({...p,tenant_id:tenant,status:'active'}));
 const modules=[
  {id:'a',programme_id:'p',code:'ACC301',title:'Bookkeeping',lecturer_id:null},
  {id:'b',programme_id:'q',code:'BUS401',title:'Marketing',lecturer_id:null},
  {id:'c',programme_id:'p',code:'ACC302',title:'Payroll',lecturer_id:'synthetic-tutor'},
  {id:'d',programme_id:'q',code:'BUS402',title:'Leadership',lecturer_id:'synthetic-tutor'},
 ].map(m=>({...m,tenant_id:tenant,status:'active'}));
 const queue=modules.map(m=>({
  tenant_id:tenant,batch:'jan-2027-v1',programme_id:m.programme_id,module_id:m.id,
  programme_code:programmes.find(p=>p.id===m.programme_id)!.course_number,module_code:m.code,module_title:m.title,
  lesson_sections:Array.from({length:4},()=>({label:'Exercise',text:'Synthetic'})),
  proposed_on:m.lecturer_id?'2027-01-05':'2027-01-04',start_time:'09:00',end_time:'10:30',
  room:m.id==='d'?'ROOM10A':'MAIN20',capacity:m.id==='d'?10:20,
 }));
 const records=await academicRecords(context,'centre_director',{
  tenants:[{id:tenant,slug:'synthetic-centre',name:'Synthetic training centre',status:'active'}],
  programmes,modules,student_enrolments:[],scheduled_lectures:[],unipathway_lessons:[],uni_teaching_review_queue:queue,
 });
 await page.goto('/director/programmes?school=finance');
 await dismissConsent(page);
 const panel=page.getByRole('region',{name:'Private teaching review'});
 await panel.getByRole('button',{name:'Review lesson drafts'}).click();
 await expect(panel.getByRole('button',{name:/2.*Possible clashes/})).toBeVisible();
 await expect(panel.getByText(/BUS401|BUS402|synthetic-tutor/)).toHaveCount(0);
 await panel.getByRole('button',{name:/1.*Room clashes/}).click();
 await expect(panel.getByText(/Bookkeeping · ACC301/)).toBeVisible();
 await expect(panel.getByText('Room clash · 1')).toBeVisible();
 await expect(panel.getByText(/Payroll · ACC302|Tutor clash ·/)).toHaveCount(0);
 await panel.getByRole('button',{name:/1.*Tutor clashes/}).click();
 await expect(panel.getByText(/Payroll · ACC302/)).toBeVisible();
 await expect(panel.getByText('Tutor clash · 1')).toBeVisible();
 await expect(panel.getByText(/Bookkeeping · ACC301|Room clash ·/)).toHaveCount(0);
 records.overrides.set('scheduled_lectures',()=>({body:[{
  id:'foreign',tenant_id:'another-centre',module_id:'other',lecturer_id:null,room:'MAIN20',is_active:true,
  day_of_week:1,effective_from:'2026-12-01',effective_until:null,start_time:'09:00',end_time:'10:30',
 }]}));
 await panel.getByRole('button',{name:'Refresh drafts'}).click();
 await expect(panel.getByRole('alert')).toContainText('could not be checked');
 await expect(panel.getByRole('group',{name:'Filter by preparation status'})).toHaveCount(0);
 await expect(panel.getByText(/clash ·/)).toHaveCount(0);
 records.overrides.delete('scheduled_lectures');
 await panel.getByRole('button',{name:'Refresh drafts'}).click();
 await expect(panel.getByRole('button',{name:/2.*Possible clashes/})).toBeVisible();
 const reads=records.requests.filter(r=>['uni_teaching_review_queue','scheduled_lectures','unipathway_lessons','modules'].includes(r.name)&&r.method!=='OPTIONS');
 expect(reads.length).toBeGreaterThan(0);
 for(const read of reads){
  expect(read.method).toBe('GET');
  expect(read.params.get('tenant_id')).toBe('eq.'+tenant);
 }
});

test('rehearses a weekly change, staff checks and delivery without any operational write',async({page,context,browserName})=>{
 test.setTimeout(120000)
 await context.route('**/*',r=>['127.0.0.1','localhost'].includes(new URL(r.request().url()).hostname)?r.continue():r.abort())
 const prog={id:'p',course_number:'UP-L3-ACC',title:'Accounting',tenant_id:tenant,status:'active',awarding_body:'IAB',modules_count:1}
 const mod={id:'m',programme_id:'p',code:'ACC301',title:'Bookkeeping',lecturer_id:null,tenant_id:tenant,status:'active'}
 const records=await academicRecords(context,'centre_director',{
  tenants:[{id:tenant,slug:'synthetic-centre',name:'Synthetic training centre',status:'active'}],programmes:[prog],modules:[mod],student_enrolments:[],scheduled_lectures:[],unipathway_lessons:[],
  uni_teaching_review_queue:[{batch:'jan-2027-v1',tenant_id:tenant,programme_id:'p',module_id:'m',programme_code:prog.course_number,module_code:mod.code,module_title:mod.title,
  lesson_sections:Array.from({length:5},(_,i)=>({label:'Step '+i,text:'Synthetic task '+i})),room:'ROOM10A',capacity:10,proposed_on:'2027-01-04',start_time:'09:00:00',end_time:'10:30:00'}]})
 const history:Record<string,unknown>[]=[]
 let windows=[{tutor:'a',date:'2027-01-05',start:'08:00',end:'17:00',limit:16}]
 records.rpc.set('uni_january_plan',({body})=>{
  expect(body?.p_centre).toBe(tenant)
  const ev=body?.p_event as Record<string,unknown>|null
  if(ev){
   expect(ev.version).toBe(history.length);expect(ev.module).toBe('m')
   if(ev.kind==='withdraw') windows=[]
   if(ev.kind==='availability'){
    expect(ev).toMatchObject({date:'2027-01-05',tutor:'a',start:'08:00',end:'17:00',limit:12})
    windows=[{tutor:'a',date:'2027-01-05',start:'08:00',end:'17:00',limit:12}]
   }
   history.unshift({...ev,actor:'synthetic-director',revision:history.length+1,current:true,at:'2026-12-25T10:00:00Z',detail:ev.result||'Proposed session'})
  }
  return {body:{tenant,batch:'jan-2027-v1',version:history.length,source:'fixture',modules:[{module:'m',programme:'p',spec:false,rights:false,curriculum:false,eventAt:null,linked:null,decision:false,eligible:['a']}],
  decisions:[],commitments:[],staff:[{name:'Sample lecturer',id:'a',validUntil:'2027-02-01'}],windows,history}}
 })
 await page.goto('/director/programmes?school=finance');await dismissConsent(page)
 const panel=page.getByRole('region',{name:'Private teaching review'})
 await panel.getByRole('button',{name:'Review lesson drafts'}).click()
 await panel.getByRole('button',{name:'Open weekly planner'}).click()
 const planner=panel.getByRole('region',{name:'January weekly planner'})
 const click=(name:string)=>planner.getByRole('button',{name,exact:true}).click()
 await click('Load centre evidence')
 await expect(planner.getByText(/Centre evidence loaded/).first()).toBeVisible()
 if(browserName==='chromium'&&page.viewportSize()!.width>=1200){
  await planner.getByRole('button',{name:/Bookkeeping/}).dragTo(planner.getByRole('group',{name:'Teaching day 2027-01-05'}))
 }else await planner.getByLabel('Teaching date').selectOption('2027-01-05')
 await expect(planner.getByLabel('Teaching date')).toHaveValue('2027-01-05')
 await expect(planner.getByRole('button',{name:'Apply to rehearsal'})).toBeDisabled()
 await planner.getByLabel(/Reason or evidence/).fill('Move to Tuesday')
 await click('Apply to rehearsal')
 await expect(planner.getByText(/Moved in this rehearsal/)).toBeVisible()
 await click('Log proposed time')
 await expect(planner.getByText(/Private record confirmed/)).toBeVisible()
 await click('Staffing')
 await expect(planner.getByText(/Sample lecturer · 1.5 of 16/)).toBeVisible()
 await planner.getByLabel(/Reason or evidence/).fill('Synthetic withdrawal')
 await click('Withdraw window')
 await expect(planner.getByText(/No supported suggestion/)).toBeVisible()
 await planner.getByLabel(/Reason or evidence/).fill('Synthetic timetable')
 await planner.getByLabel('Weekly limit in hours').fill('12')
 await click('Record planning window')
 await expect(planner.getByText(/Sample lecturer · 1.5 of 12/)).toBeVisible()
 await click('Academic review')
 await planner.getByText('Read 5 lesson sections').click()
 await expect(planner.getByText('Synthetic task 4')).toBeVisible()
 await planner.getByLabel(/Reason or evidence/).fill('Check sample assessment')
 await click('Log · Changes requested')
 await expect(planner.getByText(/Private record confirmed/)).toBeVisible()
 await click('History')
 await expect(planner.getByText(/Check sample assessment/)).toBeVisible()
 await click('Rehearse')
 for(const mode of ['Classroom','Online','Hybrid']){
  await click(mode)
  for(let i=0;i<4;i++){
   if(i===1)await click('10:30')
   if(mode!=='Online')await planner.getByRole('checkbox',{name:/Room ·/}).check()
   if(mode!=='Classroom')await planner.getByRole('checkbox',{name:/Online ·/}).check()
   await click('Continue rehearsal')
  }
  await expect(planner.getByText(/walkthrough complete/)).toBeVisible()
 }
 await click('Undo last move (1)')
 await expect(planner.getByLabel('Teaching date')).toHaveValue('2027-01-04')
 expect(await planner.evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(1)
 records.overrides.set('uni_january_plan',()=>({status:403,body:{message:'MFA needed'}}))
 await click('Reload evidence')
 await expect(planner.getByText(/Shared records unavailable/)).toBeVisible()
 await click('Staffing')
 await expect(planner.getByText(/No supported suggestion/)).toBeVisible()
 expect(history.map(h=>h.kind)).toEqual(['academic','availability','withdraw','move'])
 expect(records.requests.filter(r=>!['GET','HEAD','OPTIONS'].includes(r.method)&&['modules','programmes','scheduled_lectures','teaching_assignments','uni_teaching_review_queue','unipathway_lessons'].includes(r.name))).toHaveLength(0)
})
