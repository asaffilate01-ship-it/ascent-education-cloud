import {cleanup,fireEvent,render,screen,waitFor,within} from '@testing-library/react';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {MemoryRouter} from 'react-router-dom';

const state=vi.hoisted(()=>({
 user:{id:'director',tenantId:'centre-a',role:'centre_director',roles:['centre_director']} as {id:string;tenantId:string;role:string;roles:string[]},
 fail:false,failDelivery:false,
 tables:{} as Record<string,Record<string,unknown>[]>,
 queries:[] as {table:string;filters:{column:string;value:unknown}[]}[],
}));
vi.mock('@/contexts/AuthContext',()=>({useAuth:()=>({user:state.user})}));
vi.mock('@/components/layout/DashboardLayout',()=>({
 default:({title,children}:{title:string;children:React.ReactNode})=><main><h1>{title}</h1>{children}</main>
}));
vi.mock('@/lib/db',()=>({db:{from:(table:string)=>{
 const filters:{column:string;value:unknown}[]=[];
 const query={
  select:()=>query,
  eq:(column:string,value:unknown)=>{filters.push({column,value});return query;},
  in:(column:string,values:unknown[])=>{filters.push({column,value:values});return query;},
  order:()=>query,
  range:async(start:number,end:number)=>{
   state.queries.push({table,filters:[...filters]});
   if(state.fail||(state.failDelivery&&table==='unipathway_lessons'))return {data:null,error:{message:'permission denied'}};
   const data=(state.tables[table]||[]).filter(r=>filters.every(f=>Array.isArray(f.value)?f.value.includes(r[f.column]):r[f.column]===f.value));
   return {data:data.slice(start,end+1),error:null};
  },
 };return query;
}}}));
import CourseContentHub from '@/pages/learning/CourseContentHub';
const page=()=>render(<MemoryRouter><CourseContentHub/></MemoryRouter>);
beforeEach(()=>{
 state.user={id:'director',tenantId:'centre-a',role:'centre_director',roles:['centre_director']};
 state.fail=false;state.failDelivery=false;state.queries=[];
 state.tables={
  programmes:[
   {id:'p1',tenant_id:'centre-a',title:'Business Diploma',level:'Level 4',awarding_body:'OTHM',status:'active',course_number:'Q-001'},
   {id:'p2',tenant_id:'centre-b',title:'Outside programme',level:'Level 3',awarding_body:'QUALIFI',status:'active'},
  ],
  modules:[
   {id:'m1',tenant_id:'centre-a',programme_id:'p1',title:'Business Foundations',lecturer_id:'teacher'},
   {id:'m2',tenant_id:'centre-a',programme_id:'p1',title:'Operations',lecturer_id:'other-teacher'},
   {id:'m3',tenant_id:'centre-b',programme_id:'p2',title:'Cross-centre',lecturer_id:'teacher'},
  ],
  unipathway_module_materials:[
   {id:'own',tenant_id:'centre-a',module_id:'m1',publication_status:'published'},
   {id:'draft',tenant_id:'centre-a',module_id:'m2',publication_status:'draft'},
   {id:'cross',tenant_id:'centre-b',module_id:'m1',publication_status:'published'}
  ]
 };
});
afterEach(cleanup);

it('shows actual course and resource coverage with direct authorised upload links',async()=>{
 page();
 await screen.findByRole('heading',{name:'Course content library'});
 await screen.findByText('Business Diploma');
 expect(screen.getByRole('heading',{name:'Cambridge International'})).toBeInTheDocument();
 expect(screen.getByText('Business Foundations')).toBeInTheDocument();
 expect(screen.getAllByRole('link',{name:/^Materials$/}).some(x=>x.getAttribute('href')==='/lecturer/materials?module=m1')).toBe(true);
 expect(screen.getByText('1 published resources')).toBeInTheDocument();
 expect(screen.queryByText('Outside programme')).toBeNull();
 expect(state.queries.filter(q=>q.table==='programmes').every(q=>q.filters.some(f=>f.column==='tenant_id'&&f.value==='centre-a'))).toBe(true);
});

it('limits a lecturer to their own allocated modules even within the same centre',async()=>{
 state.user={id:'teacher',tenantId:'centre-a',role:'lecturer',roles:['lecturer']};
 page();
 await screen.findByText('Business Foundations');
 expect(screen.queryByText('Operations')).toBeNull();
 expect(screen.queryByText('Manage programme records')).toBeNull();
 expect(state.queries.find(q=>q.table==='modules')?.filters).toContainEqual({column:'lecturer_id',value:'teacher'});
});

it('denies a student or another unassigned active role without querying catalogue data',async()=>{
 state.user={id:'student',tenantId:'centre-a',role:'student',roles:['student','lecturer']};
 page();
 expect(screen.getByRole('alert')).toHaveTextContent('verified centre assignment');
 expect(state.queries).toHaveLength(0);
});

it('avoids partial counts or material links on an inventory error',async()=>{
 state.fail=true;page();
 await screen.findByRole('alert');
 expect(screen.queryByText('Business Diploma')).toBeNull();
 expect(screen.queryByRole('link',{name:/^Materials$/})).toBeNull();
 state.fail=false;fireEvent.click(screen.getByRole('button',{name:'Retry'}));
 await waitFor(()=>expect(screen.queryByRole('alert')).toBeNull());
});

it('opens verified delivery evidence, filters gaps and links to individual teaching workflows',async()=>{
 state.user={id:'teacher',tenantId:'centre-a',role:'lecturer',roles:['lecturer']};
 state.tables.unipathway_lessons=[{id:'lesson',tenant_id:'centre-a',module_id:'m1',status:'published'}];
 state.tables.unipathway_assessment_briefs=[{id:'brief',tenant_id:'centre-a',module_id:'m1',status:'draft'}];
 state.tables.unipathway_exam_syllabuses=[{id:'syllabus',tenant_id:'centre-a',module_id:'m1',course_delivery_status:'approved_for_tuition',authorisation_status:'unverified'}];
 state.tables.unipathway_syllabus_objectives=[{id:'objective',tenant_id:'centre-a',syllabus_id:'syllabus',objective_code:'LO1'}];
 page();fireEvent.click(await screen.findByRole('button',{name:'Open delivery inventory'}));
 const card=await screen.findByRole('article',{name:'Delivery: Business Foundations'});
 expect(within(card).getByText('1 reviewed of 1 visible · 1 objectives recorded')).toBeInTheDocument();
 expect(within(card).getByText('No published assessment brief visible')).toBeInTheDocument();
 expect(within(card).getByRole('link',{name:'Individual learning plans'})).toHaveAttribute('href','/lecturer/learning-plans?module=m1');
 expect(screen.queryByRole('article',{name:'Delivery: Operations'})).toBeNull();
 fireEvent.change(screen.getByLabelText('Delivery priority'),{target:{value:'lessons'}});
 expect(screen.getByText('No delivery modules match these filters.')).toBeInTheDocument();
 fireEvent.click(screen.getByRole('button',{name:'Clear delivery filters'}));
 expect(screen.getByRole('article',{name:'Delivery: Business Foundations'})).toBeInTheDocument();
 expect(state.queries.filter(q=>q.table==='unipathway_lessons').every(q=>q.filters.some(f=>f.column==='tenant_id'&&f.value==='centre-a'))).toBe(true);
});
it('does not show partial delivery totals after a lesson inventory failure and retries independently',async()=>{
 state.failDelivery=true;
 page();fireEvent.click(await screen.findByRole('button',{name:'Open delivery inventory'}));
 await screen.findByText(/Delivery records could not be fully verified/);
 expect(screen.queryByRole('article',{name:/Delivery:/})).toBeNull();
 expect(screen.queryByLabelText('Visible delivery totals')).toBeNull();
 state.failDelivery=false;fireEvent.click(screen.getByRole('button',{name:'Refresh delivery evidence'}));
 await screen.findByRole('article',{name:'Delivery: Business Foundations'});
});

it('opens a verified programme-specific delivery inventory from management navigation',async()=>{
 render(<MemoryRouter initialEntries={['/director/course-content?programme=p1']}><CourseContentHub/></MemoryRouter>);
 await screen.findByRole('article',{name:'Delivery: Business Foundations'});
 expect(screen.getByLabelText('Delivery programme')).toHaveValue('p1');
 expect(screen.getByRole('button',{name:'Close delivery inventory'})).toBeInTheDocument();
 expect(screen.queryByRole('article',{name:'Delivery: Cross-centre'})).toBeNull();
});
it('does not use a foreign programme URL preference to load foreign modules',async()=>{
 render(<MemoryRouter initialEntries={['/director/course-content?programme=p2']}><CourseContentHub/></MemoryRouter>);
 fireEvent.click(await screen.findByRole('button',{name:'Open delivery inventory'}));
 await screen.findByRole('article',{name:'Delivery: Business Foundations'});
 expect(screen.getByLabelText('Delivery programme')).toHaveValue('');
 expect(screen.queryByRole('article',{name:'Delivery: Cross-centre'})).toBeNull();
});

it('shows independent preparation through its actual programme code, not as an external award or an inferred title match',async()=>{
 state.tables.programmes.push({id:'p3',tenant_id:'centre-a',title:'IELTS Academic Preparation (Independent)',level:'Preparation',awarding_body:'INDEPENDENT_PREPARATION',status:'draft'});
 state.tables.programmes.push({id:'p4',tenant_id:'centre-a',title:'Unmapped IELTS programme',level:'Preparation',awarding_body:'UNKNOWN',status:'draft'});
 state.tables.modules.push({id:'m4',tenant_id:'centre-a',programme_id:'p3',title:'Speaking foundations',lecturer_id:'teacher'});
 page();
 const section=await screen.findByRole('region',{name:'UniPathway independent preparation'});
 await within(section).findByText('IELTS Academic Preparation (Independent)');
 expect(within(section).getByText('Speaking foundations')).toBeInTheDocument();
 expect(within(section).getByRole('link',{name:'Lessons'})).toHaveAttribute('href','/lecturer/lessons?module=m4');
 expect(within(section).getByText(/No external award or exam-entry authority/)).toBeInTheDocument();
 expect(within(section).queryByText('Unmapped IELTS programme')).toBeNull();
 fireEvent.change(screen.getByLabelText('Awarding body, examination board or independent preparation'),{target:{value:'independent-preparation'}});
 expect(screen.queryByRole('heading',{name:'OTHM'})).toBeNull();
 expect(screen.getByRole('region',{name:'UniPathway independent preparation'})).toBeInTheDocument();
});
