import {afterEach,expect,it,vi} from 'vitest';
import {cleanup,render,screen,waitFor} from '@testing-library/react';
import IELTSReadinessPanel from '@/components/ielts/IELTSReadinessPanel';
const state=vi.hoisted(()=>({result:{data:null,error:{message:'unavailable'}} as {data:unknown;error:unknown}}));
vi.mock('@/integrations/supabase/client',()=>({supabase:{from:()=>{const chain={select:()=>chain,eq:()=>chain,order:()=>chain,limit:()=>Promise.resolve(state.result)};return chain;}}}));
afterEach(cleanup);
it('does not report a zero or complete coverage percentage when speaking evidence fails',async()=>{
 state.result={data:null,error:{message:'unavailable'}};
 render(<IELTSReadinessPanel tenant="centre" student="student" track="academic" submissions={[]} onSelectWeek={vi.fn()}/>);
 await screen.findByRole('alert');
 expect(screen.getByText('Evidence summary incomplete')).toBeInTheDocument();
 expect(screen.queryByText(/% evidence coverage/)).toBeNull();
 expect(screen.getByText(/Evidence unavailable · Check again/)).toBeInTheDocument();
});
it('separates unfinished learner work and tutor review from confirmed speaking evidence',async()=>{
 state.result={data:[],error:null};
 render(<IELTSReadinessPanel tenant="centre" student="student" track="academic" submissions={[{unit_week:1,skill:'diagnostic'},{unit_week:2,skill:'listening'},{unit_week:3,skill:'reading'},{unit_week:4,skill:'writing'}]} onSelectWeek={vi.fn()}/>);
 await waitFor(()=>expect(screen.getByText(/% evidence coverage/)).toBeInTheDocument());
 expect(screen.getByRole('button',{name:/Continue Week 5/})).toBeInTheDocument();
 expect(screen.getByText('1 recorded activities waiting for review.')).toBeInTheDocument();
});
