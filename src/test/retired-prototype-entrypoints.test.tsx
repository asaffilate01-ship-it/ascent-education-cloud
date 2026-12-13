import {afterEach,describe,expect,it,vi} from 'vitest';
import {cleanup,render,screen} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
const state=vi.hoisted(()=>({user:null as null|{id:string;tenantId:string;role:string;roles:string[]}}));
vi.mock('@/contexts/AuthContext',()=>({useAuth:()=>({user:state.user})}));
vi.mock('@/components/layout/DashboardLayout',()=>({default:({children}:{children:React.ReactNode})=><main>{children}</main>}));
import VirtualClassroom from '@/pages/classroom/VirtualClassroom';
import StudentLabWorkspace from '@/pages/labs/StudentLabWorkspace';
import LecturerMarking from '@/pages/lecturer/LecturerMarking';
afterEach(()=>{cleanup();state.user=null;});
const account=(role:string,roles=[role])=>({id:'synthetic',tenantId:'centre',role,roles});
describe('retired prototype entry points',()=>{
 it('only offers the active role classroom without fake participants or media controls',()=>{
  state.user=account('student');
  const view=render(<MemoryRouter><VirtualClassroom/></MemoryRouter>);
  expect(screen.getByRole('link',{name:'Open my classroom'})).toHaveAttribute('href','/student/classroom');
  expect(screen.queryByText('Sara Ali')).toBeNull();
  expect(screen.queryByRole('button',{name:'End'})).toBeNull();
  state.user=account('lecturer');view.rerender(<MemoryRouter><VirtualClassroom/></MemoryRouter>);
  expect(screen.getByRole('link',{name:'Open my classroom'})).toHaveAttribute('href','/lecturer/classroom');
  state.user=account('lecturer',['student']);view.rerender(<MemoryRouter><VirtualClassroom/></MemoryRouter>);
  expect(screen.queryByRole('link',{name:'Open my classroom'})).toBeNull();
 });
 it('links students to current gated lab and support routes, without exposing them to a different active role',()=>{
  state.user=account('student');
  const view=render(<MemoryRouter><StudentLabWorkspace/></MemoryRouter>);
  expect(screen.getByRole('link',{name:'Open course practical labs'})).toHaveAttribute('href','/student/labs');
  expect(screen.getByRole('link',{name:'Managed lab access'})).toHaveAttribute('href','/student/managed-labs');
  expect(screen.getByRole('link',{name:'Contact student support'})).toHaveAttribute('href','/student/support');
  state.user=account('lecturer',['lecturer','student']);view.rerender(<MemoryRouter><StudentLabWorkspace/></MemoryRouter>);
  expect(screen.queryByRole('link',{name:'Open course practical labs'})).toBeNull();
 });
 it('separates lecturer preparation from assigned independent marking',()=>{
  state.user=account('lecturer',['lecturer','assessor']);
  const view=render(<MemoryRouter><LecturerMarking/></MemoryRouter>);
  expect(screen.getByRole('link',{name:'Open assessment briefs'})).toHaveAttribute('href','/lecturer/assessments');
  expect(screen.queryByRole('link',{name:'Open independent marking queue'})).toBeNull();
  state.user=account('assessor',['lecturer','assessor']);view.rerender(<MemoryRouter><LecturerMarking/></MemoryRouter>);
  expect(screen.getByRole('link',{name:'Open independent marking queue'})).toHaveAttribute('href','/assessor/queue');
  expect(screen.queryByRole('button',{name:/submit grade/i})).toBeNull();
 });
});
