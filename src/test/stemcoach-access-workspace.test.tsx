import {afterEach,expect,it,vi} from 'vitest';
import {cleanup,render,screen,fireEvent,waitFor,act} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import STEMCoachLearningAccess from '@/components/student/STEMCoachLearningAccess';
import {activeDashboardTab} from '@/lib/mobileTabRoutes';
const state=vi.hoisted(()=>({user:{id:'learner',tenantId:'centre',role:'student',roles:['student']},rpc:vi.fn()}));
vi.mock('@/contexts/AuthContext',()=>({useAuth:()=>({user:state.user})}));
vi.mock('@/integrations/supabase/client',()=>({supabase:{rpc:state.rpc}}));
afterEach(()=>{cleanup();vi.unstubAllEnvs();state.rpc.mockReset();state.user={id:'learner',tenantId:'centre',role:'student',roles:['student']};});
const widget=(enrolled=true)=><MemoryRouter><STEMCoachLearningAccess enrolled={enrolled}/></MemoryRouter>;
it('shows a retryable error and recovers only with a verified link',async()=>{
 vi.stubEnv('VITE_STEMCOACH_APP_URL','https://stemcoach.app');
 state.rpc.mockResolvedValueOnce({data:null,error:{message:'unavailable'}}).mockResolvedValueOnce({data:[{stemcoach_slug:'centre-one'}],error:null});
 render(widget());await screen.findByRole('alert');
 expect(screen.queryByRole('link',{name:/Request STEMCoach access/})).toBeNull();
 fireEvent.click(screen.getByRole('button',{name:'Retry connection'}));
 expect(await screen.findByRole('link',{name:/Request STEMCoach access/})).toHaveAttribute('href','https://stemcoach.app/join-institution?code=centre-one');
});
it('does not read for an unverified role or missing enrolment',()=>{
 render(widget(false));expect(state.rpc).not.toHaveBeenCalled();cleanup();
 state.user.role='lecturer';state.user.roles=['lecturer'];render(widget());
 expect(screen.getByRole('alert')).toBeInTheDocument();expect(state.rpc).not.toHaveBeenCalled();
});
it('does not expose a previous account response after switching users',async()=>{
 vi.stubEnv('VITE_STEMCOACH_APP_URL','https://stemcoach.app');
 let resolve!:(v:unknown)=>void;
 state.rpc.mockImplementationOnce(()=>new Promise(r=>{resolve=r;})).mockResolvedValueOnce({data:[],error:null});
 const view=render(widget());await waitFor(()=>expect(state.rpc).toHaveBeenCalledTimes(1));
 state.user={...state.user,id:'second'};view.rerender(widget());
 await screen.findByText(/No verified STEMCoach centre connection/);
 await act(async()=>resolve({data:[{stemcoach_slug:'old-centre'}],error:null}));
 expect(screen.queryByRole('link',{name:/Request STEMCoach access/})).toBeNull();
});
it('keeps the new workspace in the Courses navigation section',()=>{
 expect(activeDashboardTab('student',['/student','/student/courses'],'/student/stemcoach')).toBe('/student/courses');
});
