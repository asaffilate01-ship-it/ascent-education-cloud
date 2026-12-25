import {afterEach,expect,it,vi} from 'vitest';
import {cleanup,fireEvent,render,screen,waitFor} from '@testing-library/react';
import EmployerLearning from '@/pages/employer/EmployerLearning';

const mock=vi.hoisted(()=>({rpc:vi.fn(),rows:vi.fn()}));
vi.mock('@/lib/db',()=>({db:{rpc:mock.rpc}}));
vi.mock('@/lib/workflowRows',()=>({workflowRows:mock.rows}));

const records:Record<string,unknown[]>={
 schools:[{id:'school-1',tenant_id:'tenant-1',code:'technology',active:true}],
 course_catalogue:[{id:'course-1',tenant_id:'tenant-1',school_id:'school-1',title:'Synthetic course',active:true,approval_status:'approved'}],
 corporate_learning_accounts:[{id:'account-1',tenant_id:'tenant-1',employer_id:'employer-1',active:true}],
 corporate_course_offers:[{id:'offer-1',tenant_id:'tenant-1',course_id:'course-1',corporate_account_id:'account-1',agreement_ref:'AGREEMENT-1',seats:5,status:'proposed',proposed_by:'director-1',seat_revision:0}],
 corporate_seat_allocations:[],
};

afterEach(()=>{cleanup();mock.rpc.mockReset();mock.rows.mockReset()});

it('sends the selected agreement and revision when confirming a reviewed offer',async()=>{
 mock.rows.mockImplementation((_db:unknown,table:string)=>Promise.resolve({data:records[table]||[],error:null}));
 mock.rpc.mockResolvedValue({data:{tenant:'tenant-1',actor:'director-2',action:'confirm',offer:'offer-1',revision:1},error:null});
 render(<EmployerLearning tenant="tenant-1" actor="director-2" employers={[{id:'employer-1',name:'Synthetic employer',status:'verified'}]}/>);
 fireEvent.click(screen.getByRole('button',{name:'Open seat register'}));
 const confirm=await screen.findByRole('button',{name:'Confirm reviewed agreement'});
 fireEvent.change(screen.getByLabelText('Evidence reference'),{target:{value:'REVIEW-123'}});
 fireEvent.click(confirm);
 await waitFor(()=>expect(mock.rpc).toHaveBeenCalledWith('manage_uni_corporate_training',{
  p_tenant:'tenant-1',p_action:'confirm',p_offer:'offer-1',p_revision:0,p_evidence:'REVIEW-123',
 }));
 expect(await screen.findByText('Change recorded. No invitation or enrolment was created.')).toBeVisible();
});
