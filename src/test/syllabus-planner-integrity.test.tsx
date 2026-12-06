import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import {cleanup,fireEvent,render,screen,waitFor} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import CentreSyllabusPlanner from '@/pages/programme/CentreSyllabusPlanner';
import {verifySyllabusSnapshot,syllabusWorkspaceAllowed,nextSyllabusObjectivePosition,mockLocalTimestamp,exactSyllabusRecord,type SyllabusSnapshot} from '@/lib/learning/syllabusPlanner';
import type {UserRole} from '@/types/platform';
type Row=Record<string,unknown>;
const mock=vi.hoisted(()=>({
 user:{id:'director',tenantId:'centre',role:'centre_director' as UserRole,roles:['centre_director'] as UserRole[]},
 tables:{} as Record<string,Row[]>,calls:[] as {table:string;filters:Record<string,unknown>;from:number;to:number}[],writes:[] as {table:string;row:Row}[],rpc:vi.fn(),insert:vi.fn(),failed:false,
}));
vi.mock('@/contexts/AuthContext',()=>({useAuth:()=>({user:mock.user,loading:false})}));
vi.mock('@/components/layout/DashboardLayout',()=>({default:({children,title}:{children:React.ReactNode;title:string})=><main><h1>{title}</h1>{children}</main>}));
vi.mock('sonner',()=>({toast:{success:vi.fn(),error:vi.fn()}}));
vi.mock('@/lib/db',()=>({db:{rpc:mock.rpc,from:(table:string)=>{
 const filters:Record<string,unknown>={};
 const q={
  select:()=>q,eq:(key:string,value:unknown)=>{filters[key]=value;return q;},in:(key:string,value:unknown[])=>{filters[key]=value;return q;},order:()=>q,
  range:async(from:number,to:number)=>{mock.calls.push({table,filters:{...filters},from,to});if(mock.failed&&from>=250)return {data:null,error:{message:'Unavailable'}};return {data:(mock.tables[table]||[]).filter(row=>Object.entries(filters).every(([key,value])=>Array.isArray(value)?value.includes(row[key]):row[key]===value)).slice(from,to+1),error:null};},
  insert:async(row:Row)=>{mock.writes.push({table,row});return mock.insert(table,row);},
 };return q;
}}}));
const moduleRow={id:'module',title:'Mathematics',programme_id:'programme',tenant_id:'centre'};
const syllabus={id:'syllabus',tenant_id:'centre',module_id:'module',family:'pakistan_board',awarding_body:'Example Board',examination:'Grade 10',subject:'Fractions',qualification_level:null,specification_version:'2026 v1',specification_source:'Official syllabus reference',grading_model:'board_marks',course_delivery_status:'planned',authorisation_status:'unverified',official_exam_registration_enabled:false,created_by:'director',curriculum_reviewed_by:null,curriculum_reviewed_at:null};
const objective=(n:number)=>({id:'objective-'+n,tenant_id:'centre',syllabus_id:'syllabus',objective_code:'LO'+n,objective_text:'Explain and independently demonstrate the learning objective.',topic:'Topic '+n,display_order:n,requires_supervised_practical:false});
const time='2026-11-29T10:00:00Z';
const draftMock={id:'mock',tenant_id:'centre',syllabus_id:'syllabus',title:'Practice paper',status:'draft',starts_at:null,duration_minutes:90,created_by:'director',approved_by:null,published_at:null};
const snapshot=():SyllabusSnapshot=>({modules:[moduleRow],syllabuses:[syllabus],objectives:[objective(1),objective(3)],mocks:[draftMock]});
beforeEach(()=>{
 mock.user={id:'director',tenantId:'centre',role:'centre_director',roles:['centre_director']};mock.calls=[];mock.writes=[];mock.failed=false;
 mock.tables={modules:[{...moduleRow}],unipathway_exam_syllabuses:[{...syllabus}],unipathway_syllabus_objectives:[objective(1),objective(3)],unipathway_mock_exam_events:[{...draftMock}]};
 mock.rpc.mockReset().mockImplementation(async(name:string)=>{
  if(name==='approve_unipathway_teaching_syllabus')Object.assign(mock.tables.unipathway_exam_syllabuses[0],{course_delivery_status:'approved_for_tuition',curriculum_reviewed_by:'director',curriculum_reviewed_at:time});
  if(name==='publish_unipathway_mock')Object.assign(mock.tables.unipathway_mock_exam_events[0],{status:'published',approved_by:'director',published_at:time});
  return {data:null,error:null};
 });
 mock.insert.mockReset().mockImplementation(async(table:string,row:Row)=>{mock.tables[table].push({...row});return {error:null};});
 vi.spyOn(window,'confirm').mockReturnValue(true);
});
afterEach(()=>{cleanup();vi.restoreAllMocks();});
const mount=()=>render(<MemoryRouter><CentreSyllabusPlanner/></MemoryRouter>);
async function select(){mount();fireEvent.click(await screen.findByRole('button',{name:/Fractions · Grade 10/}));}
describe('curriculum scope and integrity',()=>{
 it('requires active academic management membership and an assigned centre',()=>{
  expect(syllabusWorkspaceAllowed(mock.user)).toBe(true);
  expect(syllabusWorkspaceAllowed({...mock.user,role:'student',roles:['student','centre_director']})).toBe(false);
  expect(syllabusWorkspaceAllowed({...mock.user,tenantId:undefined})).toBe(false);
 });
 it('verifies parent relationships, duplicates and recorded review evidence',()=>{
  expect(verifySyllabusSnapshot(snapshot(),'centre').objectives).toHaveLength(2);
  expect(()=>verifySyllabusSnapshot({...snapshot(),modules:[{...moduleRow,tenant_id:'other'}]},'centre')).toThrow();
  expect(()=>verifySyllabusSnapshot({...snapshot(),objectives:[objective(1),{...objective(1),id:'different'}]},'centre')).toThrow();
  expect(()=>verifySyllabusSnapshot({...snapshot(),syllabuses:[{...syllabus,course_delivery_status:'approved_for_tuition'}]},'centre')).toThrow();
  expect(()=>verifySyllabusSnapshot({...snapshot(),mocks:[{...draftMock,status:'published'}]},'centre')).toThrow();
 });
 it('uses the next recorded position rather than count and validates device-local mock times',()=>{
  expect(nextSyllabusObjectivePosition(snapshot().objectives,'syllabus')).toBe(4);
  expect(nextSyllabusObjectivePosition([objective(200)],'syllabus')).toBeNull();
  expect(mockLocalTimestamp('')).toBeNull();
  expect(mockLocalTimestamp('2026-11-29T10:30')).toBe(new Date('2026-11-29T10:30').toISOString());
  expect(()=>mockLocalTimestamp('2026-02-30T10:30')).toThrow();
  expect(exactSyllabusRecord([{id:'a',starts_at:'2026-11-29T15:00:00+05:00'}] as {id:string;starts_at:string}[],{id:'a',starts_at:time})).toBe(true);
 });
 it('does not query a default centre for an unassigned global owner',async()=>{
  mock.user={id:'owner',tenantId:'',role:'superadmin',roles:['superadmin']};mount();
  expect(await screen.findByRole('alert')).toHaveTextContent('No default centre is assumed');expect(mock.calls).toHaveLength(0);
 });
 it('loads all pages, preserves complete totals and filters the records',async()=>{
  mock.tables.unipathway_exam_syllabuses=Array.from({length:251},(_,i)=>({...syllabus,id:'s-'+i,subject:'Subject '+String(i).padStart(3,'0')}));
  mock.tables.unipathway_syllabus_objectives=[];mock.tables.unipathway_mock_exam_events=[];
  mount();await screen.findByText('251 of 251 curriculum routes match.');
  expect(mock.calls.filter(c=>c.table==='unipathway_exam_syllabuses').map(c=>c.from)).toEqual([0,250]);
  fireEvent.change(screen.getByLabelText('Find syllabus'),{target:{value:'Subject 250'}});
  expect(screen.getByText('1 of 251 curriculum routes match.')).toBeInTheDocument();
  expect(screen.getByRole('button',{name:/Subject 250 · Grade 10/})).toBeInTheDocument();
 });
 it('records a practical objective with a verified position and confirms exact stored data',async()=>{
  await select();
  fireEvent.change(screen.getByLabelText('Objective code'),{target:{value:'LO4'}});
  fireEvent.change(screen.getByLabelText('Topic'),{target:{value:'Practical fractions'}});
  fireEvent.change(screen.getByLabelText('Learning outcome'),{target:{value:'Demonstrate equivalent fractions using supervised learning equipment.'}});
  fireEvent.click(screen.getByRole('checkbox',{name:'Requires supervised practical evidence'}));
  fireEvent.click(screen.getByRole('button',{name:'Add learning outcome'}));
  await screen.findByText('Learning outcome verified.');
  expect(mock.writes).toHaveLength(1);expect(mock.writes[0].row).toMatchObject({display_order:4,requires_supervised_practical:true,tenant_id:'centre',syllabus_id:'syllabus'});
  expect(screen.getByText('Supervised practical evidence required')).toBeInTheDocument();
 });
 it('keeps external registration unchanged while verifying local teaching and mock approval',async()=>{
  await select();
  expect(screen.getByRole('button',{name:'Approve mock'})).toBeDisabled();
  fireEvent.click(screen.getByRole('button',{name:'Academic approval for teaching'}));
  await screen.findByText('Local teaching approval verified. No external examination authority granted.');
  expect(mock.rpc.mock.calls[0]).toEqual(['approve_unipathway_teaching_syllabus',{p_syllabus:'syllabus'}]);
  fireEvent.click(screen.getByRole('button',{name:'Approve mock'}));
  await screen.findByText('Internal mock publication verified.');
  expect(mock.tables.unipathway_exam_syllabuses[0].official_exam_registration_enabled).toBe(false);
 });
 it('reconciles a committed objective with a lost receipt without a duplicate write',async()=>{
  await select();
  mock.insert.mockImplementationOnce(async(table:string,row:Row)=>{mock.tables[table].push({...row});return {error:{message:'Response lost'}};});
  fireEvent.change(screen.getByLabelText('Objective code'),{target:{value:'LO4'}});
  fireEvent.change(screen.getByLabelText('Topic'),{target:{value:'Further fractions'}});
  fireEvent.change(screen.getByLabelText('Learning outcome'),{target:{value:'Explain and independently demonstrate the fourth learning outcome.'}});
  fireEvent.click(screen.getByRole('button',{name:'Add learning outcome'}));
  await screen.findByText(/The action could not be confirmed/);
  expect(screen.getByRole('button',{name:'Add learning outcome'})).toBeDisabled();
  fireEvent.click(screen.getByRole('button',{name:'Refresh curriculum records'}));
  await screen.findByText('Learning outcome verified.');
  expect(mock.writes).toHaveLength(1);
  await waitFor(()=>expect(screen.getByLabelText('Objective code')).toHaveValue(''));
 });
});
