import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {act,cleanup,fireEvent,render,screen} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import IELTSClassAgenda from '@/components/ielts/IELTSClassAgenda';
import IELTSWeekStudio from '@/components/ielts/IELTSWeekStudio';
import IELTSPracticeSprint from '@/components/ielts/IELTSPracticeSprint';
const mock=vi.hoisted(()=>({user:{id:'learner',tenantId:'centre',role:'student',roles:['student']},result:{data:[] as unknown,error:null as unknown},from:vi.fn(),eq:vi.fn(),ilike:vi.fn()}));
vi.mock('@/contexts/AuthContext',()=>({useAuth:()=>({user:mock.user})}));
vi.mock('@/lib/db',()=>({db:{from:mock.from}}));
beforeEach(()=>{
 mock.user={id:'learner',tenantId:'centre',role:'student',roles:['student']};mock.result={data:[],error:null};mock.from.mockReset();mock.eq.mockReset();mock.ilike.mockReset();
 mock.from.mockImplementation(()=>{const chain={select:()=>chain,eq:(...a:unknown[])=>{mock.eq(...a);return chain;},ilike:(...a:unknown[])=>{mock.ilike(...a);return chain;},in:()=>chain,gte:()=>chain,lte:()=>chain,order:()=>chain,limit:()=>Promise.resolve(mock.result)};return chain;});
});
afterEach(()=>{cleanup();vi.useRealTimers();});
const agenda=()=> <MemoryRouter><IELTSClassAgenda/></MemoryRouter>;
const row={id:'s1',tenant_id:'centre',module_id:'m1',title:'IELTS Writing',starts_at:'2030-01-01T09:00:00Z',ends_at:'2030-01-01T10:30:00Z',delivery_mode:'hybrid',room_name:'Room 1',status:'scheduled',teams_sync_status:'setup_required'};
it('reads only centre-scoped IELTS-title class records, separates provider hold and links to the existing student classroom',async()=>{
 mock.result={data:[row],error:null};render(agenda());
 await screen.findByText('IELTS Writing');
 expect(mock.from).toHaveBeenCalledWith('live_class_sessions');expect(mock.eq).toHaveBeenCalledWith('tenant_id','centre');expect(mock.ilike).toHaveBeenCalledWith('title','%IELTS%');
 expect(screen.getByText(/Microsoft setup pending/)).toBeInTheDocument();
 expect(screen.getByRole('link',{name:'View my class'})).toHaveAttribute('href','/student/classroom?session=s1&module=m1');
});
it('distinguishes a verified empty agenda from a failed or foreign-centre response',async()=>{
 const view=render(agenda());await screen.findByText(/No authorised upcoming IELTS-labelled/);
 mock.result={data:[{...row,tenant_id:'other'}],error:null};fireEvent.click(screen.getByRole('button',{name:'Refresh IELTS classes'}));await screen.findByRole('alert');
 expect(screen.queryByText('IELTS Writing')).not.toBeInTheDocument();
 mock.result={data:[],error:null};fireEvent.click(screen.getByRole('button',{name:'Refresh IELTS classes'}));await screen.findByText(/No authorised upcoming IELTS-labelled/);
 mock.user={id:'teacher',tenantId:'centre',role:'lecturer',roles:['lecturer']};view.rerender(agenda());
 await screen.findByRole('link',{name:'Schedule IELTS lesson'});expect(screen.queryByRole('link',{name:'All my classes'})).not.toBeInTheDocument();
});
it('switches the original lesson activities and exposes the teacher run of show without claiming a booking',()=>{
 render(<MemoryRouter><IELTSWeekStudio week={4} track="general" teacher/></MemoryRouter>);
 expect(screen.getByText(/Use original letters/)).toBeInTheDocument();
 fireEvent.click(screen.getByRole('button',{name:/Lesson 2 Precision/}));
 expect(screen.getByText(/letter tone/)).toBeInTheDocument();
 expect(screen.getByText('Suggested 90-minute teaching plan')).toBeInTheDocument();
 expect(screen.getByText(/not confirmed appointments/)).toBeInTheDocument();
});
it('provides a local timer with pause, resume and reset, no recording or provider call',()=>{
 vi.useFakeTimers();vi.setSystemTime(new Date('2030-01-01T09:00:00Z'));
 render(<IELTSPracticeSprint task="Rehearse your corrected response."/>);
 expect(screen.getByRole('timer')).toHaveTextContent('10:00');
 fireEvent.change(screen.getByLabelText('Practice duration'),{target:{value:'2'}});
 fireEvent.click(screen.getByRole('button',{name:'Start practice'}));
 act(()=>{vi.advanceTimersByTime(1000);});expect(screen.getByRole('timer')).toHaveTextContent('01:59');
 fireEvent.click(screen.getByRole('button',{name:'Pause practice'}));
 act(()=>{vi.advanceTimersByTime(5000);});expect(screen.getByRole('timer')).toHaveTextContent('01:59');
 fireEvent.click(screen.getByRole('button',{name:'Resume practice'}));
 act(()=>{vi.advanceTimersByTime(1000);});expect(screen.getByRole('timer')).toHaveTextContent('01:58');
 fireEvent.click(screen.getByRole('button',{name:'Reset timer'}));expect(screen.getByRole('timer')).toHaveTextContent('02:00');
 expect(mock.from).not.toHaveBeenCalled();
});
