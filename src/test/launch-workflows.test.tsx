import {afterEach,expect,it,vi} from 'vitest';
import {cleanup,fireEvent,render,screen} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import AcademyPractice from '@/components/AcademyPractice';
import PlacementBrief from '@/components/learning/PlacementBrief';
import WeeklyBoard from '@/components/learning/WeeklyBoard';
import CourseFactory from '@/pages/director/CourseFactory';
const fake=vi.hoisted(()=>({short:false,role:'centre_director',reads:vi.fn()}));
vi.mock('@/components/layout/DashboardLayout',()=>({default:({children}:{children:React.ReactNode})=><main>{children}</main>}));
vi.mock('@/components/StaffTaskBoard',()=>({default:({initialDraft}:{initialDraft:{detail:string}})=><p>{initialDraft.detail}</p>}));
vi.mock('@/contexts/AuthContext',()=>({useAuth:()=>({user:{tenantId:'centre',id:'me',role:fake.role,roles:['centre_director']}})}));
vi.mock('@/lib/db',()=>({db:{from:(name:string)=>({select:()=>({eq:(field:string,value:string)=>{
 fake.reads(name,field,value);
 const response={data:[{title:'Python',id:'one',tenant_id:'centre',course_family:'Technology',delivery_modes:['online'],approval_status:'draft',price_pkr:null,active:false}],count:fake.short?2:1};
 return name==='course_catalogue'?{order:async()=>response}:Promise.resolve({data:[],count:0});
}})})}}));
afterEach(()=>{cleanup();fake.short=false;fake.role='centre_director';vi.clearAllMocks()});
it('exposes only a proposed dual-mode staff task for the selected centre',async()=>{
 render(<MemoryRouter><CourseFactory/></MemoryRouter>);
 fireEvent.click(await screen.findByText('Prepare fee review'));
 expect(fake.reads).toHaveBeenCalledWith('course_factory_reviews','tenant_id','centre');
 fireEvent.change(screen.getByLabelText('Online PKR'),{target:{value:'10000'}});
 expect(screen.getByText('Prepare private task')).toBeDisabled();
 fireEvent.change(screen.getByLabelText('In class PKR'),{target:{value:'15000'}});
 fireEvent.click(screen.getByText('Prepare private task'));
 expect(screen.getByText(/Private proposal/)).toHaveTextContent('Online PKR 10,000, in class PKR 15,000');
});
it('holds partial reads and refuses unassigned roles before loading',async()=>{
 fake.short=true;
 render(<MemoryRouter><CourseFactory/></MemoryRouter>);
 expect(await screen.findByRole('alert')).toHaveTextContent('Could not verify');
 cleanup();fake.role='student';fake.reads.mockClear();
 render(<MemoryRouter><CourseFactory/></MemoryRouter>);
 expect(screen.getByRole('alert')).toHaveTextContent('verified centre');
 expect(fake.reads).not.toHaveBeenCalled();
});
it('preserves room and eligibility checks in a review task',()=>{
 const prepare=vi.fn();
 render(<WeeklyBoard rows={[{tenant_id:'a',programme_id:'p',module_id:'m',programme_code:'UP',module_code:'XYZ',module_title:'Travel',room:'A',capacity:10,proposed_on:'2027-01-09',start_time:'14:00',end_time:'15:30',batch:'jan-2027-v1',lesson_sections:[]}]}
   preview={new Map([['m',{outside:true,candidate:{changed:true,date:'2027-01-08',start:'14:00',end:'15:30'}}]])} coverage={new Map()} prepare={prepare}/>);
 fireEvent.click(screen.getByText(/Weekly room plan/));
 fireEvent.click(screen.getByText('Review with staff'));
 expect(prepare.mock.calls[0][0].detail).toContain('Find an eligible tutor');
 expect(prepare.mock.calls[0][0].detail).toContain('2027-01-08 14:00');
});
it('builds a supervised placement brief only after all sections are provided',()=>{
 const append=vi.fn();render(<PlacementBrief disabled={false} append={append}/>);
 fireEvent.click(screen.getByText(/Plan an internship/));
 expect(screen.getByText('Add to description')).toBeDisabled();
 screen.getAllByRole('textbox').forEach(field=>fireEvent.change(field,{target:{value:'Sample response'}}));
 fireEvent.click(screen.getByText('Add to description'));
 expect(append).toHaveBeenCalledWith(expect.stringContaining('Safe working arrangements'));
});
it('gives a retry summary and resets on a fresh practice attempt',()=>{
 render(<AcademyPractice subject="aviation"/>);
 for(const label of ['35 minutes','45 minutes','Next exercise','15:20 · B7','Next exercise','UP42 is now shown at 15:20 from B7.','Finish practice'])fireEvent.click(screen.getByText(label));
 expect(screen.getByText(/Correct without a retry/)).toHaveTextContent('2 of 3');
 fireEvent.click(screen.getByText('Start again'));
 expect(screen.queryByText(/Correct without a retry/)).toBeNull();
});
