import {afterEach,expect,it,vi} from 'vitest';
import {cleanup,fireEvent,render,screen} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import CaseFiles from '@/pages/CaseFiles';
import {DomainMail} from '@/components/DomainMail';

const rpc=vi.hoisted(()=>vi.fn());
vi.mock('@/lib/db',()=>({db:{rpc}}));
vi.mock('@/contexts/AuthContext',()=>({useAuth:()=>({user:{id:'u',tenantId:'c',role:'hr_officer',roles:['hr_officer'],email:'test@example.invalid'}})}));
vi.mock('@/components/layout/DashboardLayout',()=>({default:({children}:{children:React.ReactNode})=><main>{children}</main>}));
vi.mock('@/components/auth/RecruitmentVerification',()=>({default:({children}:{children:React.ReactNode})=><div>{children}</div>}));
afterEach(()=>{cleanup();rpc.mockReset()});
const files=[{id:'f',record_id:'123',kind:'staff',title:'Staff record',updated:'2026-12-01T12:00Z'}];

it('keeps composition behind explicit file selection and never queues on entry',async()=>{
 rpc.mockResolvedValueOnce({data:{files,tasks:[]}}).mockResolvedValueOnce({data:{file:'f',messages:[],tasks:[],events:[],outbox:[],sender:'test@example.invalid'}});
 render(<MemoryRouter initialEntries={['/case-files?compose=1']}><CaseFiles/></MemoryRouter>);
 fireEvent.click(await screen.findByText('Staff record'));
 expect(await screen.findByText('Save draft')).toBeVisible();
 expect(rpc.mock.calls.map(call=>call[1].p_action)).toEqual(['list','detail']);
});
it('filters the current page and separates overdue tasks from future work',async()=>{
 rpc.mockResolvedValue({data:{files,tasks:[{id:'a',due:'2000-01-01',instruction:'Past'},{id:'b',due:'2100-01-01',instruction:'Future'}]}});
 render(<MemoryRouter><CaseFiles/></MemoryRouter>);
 fireEvent.change(await screen.findByLabelText('Filter files on this page'),{target:{value:'module'}});
 expect(screen.queryByText('Staff record')).toBeNull();
 fireEvent.click(screen.getByText(/Tasks · 2/));
 fireEvent.click(screen.getByText('Overdue · 1'));
 expect(screen.getByText('Past')).toBeVisible();
 expect(screen.queryByText('Future')).toBeNull();
 expect(rpc).toHaveBeenCalledTimes(1);
});
it('removes the compose shortcut in audit mode',async()=>{
 rpc.mockResolvedValue({data:{canAudit:true,items:[],unread:0}});
 render(<DomainMail centre="c" canFile/>);
 expect(await screen.findByText('Write from case')).toHaveAttribute('href','/case-files?compose=1');
 fireEvent.click(screen.getByText('Domain archive'));
 await screen.findByText(/Restricted access/);
 expect(screen.queryByText('Write from case')).toBeNull();
});
it('opens the assigned work view directly and honours cancelled completion',async()=>{
 rpc.mockResolvedValue({data:{files,tasks:[{id:'task',due:'2027-01-01',instruction:'Check timetable'}]}});
 const confirm=vi.spyOn(window,'confirm').mockReturnValue(false);
 try{
  render(<MemoryRouter initialEntries={['/case-files?view=tasks']}><CaseFiles/></MemoryRouter>);
  expect(await screen.findByText('Tasks · 1')).toHaveAttribute('aria-pressed','true');
  fireEvent.click(screen.getByText('Mark complete'));
  expect(confirm).toHaveBeenCalledWith(expect.stringContaining('Check timetable'));
  expect(rpc).toHaveBeenCalledTimes(1);
 }finally{confirm.mockRestore()}
});
