import {MemoryRouter} from 'react-router-dom';
import {afterEach,it,vi,expect} from 'vitest';
import {cleanup,fireEvent,render,screen,waitFor} from '@testing-library/react';
import GuardianLearning from '@/pages/tuition/GuardianLearning';
const mock=vi.hoisted(()=>({rpc:vi.fn()}));
vi.mock('@/lib/db',()=>({db:{rpc:mock.rpc}}));
vi.mock('@/contexts/AuthContext',()=>({useAuth:()=>({user:{id:'p',tenantId:'t'}})}));
vi.mock('@/components/layout/DashboardLayout',()=>({default:({children}:{children:React.ReactNode})=><main>{children}</main>}));
afterEach(()=>{cleanup();vi.clearAllMocks();});
it('withdraws shared progress on revocation or failed verification',async()=>{mock.rpc.mockResolvedValueOnce({data:[{id:'p',student_name:'Learner',module_title:'Maths',goal:'Understand fractions',skills:[{skill:'Fractions',baseline:'needs_support',outcome:'independent'}]}]}).mockResolvedValue({error:{message:'unavailable'}});render(<MemoryRouter><GuardianLearning/></MemoryRouter>);await screen.findByText('Understand fractions');fireEvent.click(screen.getByText('Refresh shared progress'));await screen.findByRole('alert');expect(screen.queryByText('Understand fractions')).toBeNull();});
it('does not substitute official grades or sample learners when nothing is shared',async()=>{mock.rpc.mockResolvedValue({data:[]});render(<MemoryRouter><GuardianLearning/></MemoryRouter>);await waitFor(()=>expect(screen.getByText('No learning plans are currently shared with you.')).toBeInTheDocument());expect(screen.queryByText('Learner')).toBeNull();});

it('opens only the selected child learning summary using the actual verified link ID',async()=>{mock.rpc.mockResolvedValue({data:[{id:'p1',link_id:'child-a',student_name:'Learner A',module_title:'Maths',goal:'A private shared goal',skills:[]},{id:'p2',link_id:'child-b',student_name:'Learner B',module_title:'English',goal:'B selected learning goal',skills:[]}]});render(<MemoryRouter initialEntries={['/parent/learning?learner=child-b']}><GuardianLearning/></MemoryRouter>);await screen.findByText('B selected learning goal');expect(screen.queryByText('A private shared goal')).toBeNull();});

it.each(['', 'unavailable'])('keeps an explicit unavailable learner request private across portal navigation: %s',async learner=>{
 mock.rpc.mockResolvedValue({data:[{id:'p1',link_id:'child-a',student_name:'Learner A',module_title:'Maths',goal:'A private shared goal',skills:[]},{id:'legacy',student_name:'Learner B',module_title:'English',goal:'Legacy private shared goal',skills:[]}]});
 render(<MemoryRouter initialEntries={['/parent/learning?'+new URLSearchParams({learner,keep:'local'})+'#progress']}><GuardianLearning/></MemoryRouter>);
 await screen.findByText('No shared plan could be verified for the requested learner. Check the selected learner and their sharing permission.');
 expect(screen.queryByText('A private shared goal')).toBeNull();expect(screen.queryByText('Legacy private shared goal')).toBeNull();
 for(const link of screen.getByRole('navigation',{name:'Parent portal'}).querySelectorAll('a'))expect(new URL(link.href).searchParams.get('learner')).toBe(learner);
 expect(screen.getByRole('link',{name:'Choose a linked learner'})).toHaveAttribute('href','/parent');
});
