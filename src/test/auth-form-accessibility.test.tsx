import {cleanup,fireEvent,render,screen,within} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import LoginPage from '@/pages/auth/LoginPage';
import RegisterPage from '@/pages/auth/RegisterPage';
import ForgotPasswordPage from '@/pages/auth/ForgotPasswordPage';
import ResetPasswordPage from '@/pages/auth/ResetPasswordPage';
import NotFound from '@/pages/NotFound';
const state=vi.hoisted(()=>({demoBlocked:false,getUser:vi.fn(),resetPassword:vi.fn()}));
vi.mock('@/contexts/AuthContext',()=>({useAuth:()=>({user:null}),ROLE_HOME:{}}));
vi.mock('@/integrations/supabase/client',()=>({supabase:{auth:{getUser:state.getUser,resetPasswordForEmail:state.resetPassword,onAuthStateChange:()=>({data:{subscription:{unsubscribe:vi.fn()}}})}}}));
vi.mock('@/integrations/lovable/index',()=>({lovable:{auth:{}}}));
vi.mock('@/lib/demoAccess',async importOriginal=>({...await importOriginal<typeof import('@/lib/demoAccess')>(),demoAccountActionsBlocked:()=>state.demoBlocked}));
beforeEach(()=>{state.demoBlocked=false;state.getUser.mockReset().mockResolvedValue({data:{user:null},error:null});state.resetPassword.mockReset().mockResolvedValue({error:null});});
afterEach(cleanup);
it('labels login fields and exposes a named password toggle without losing typed text',()=>{
 render(<MemoryRouter><LoginPage/></MemoryRouter>);
 expect(screen.getAllByRole('main')).toHaveLength(1);expect(screen.getByRole('main')).toHaveAttribute('tabindex','-1');
 expect(screen.getByLabelText('Email')).toHaveAttribute('autocomplete','username');
 const password=screen.getByLabelText('Password',{exact:true});
 expect(password).toHaveAttribute('autocomplete','current-password');
 fireEvent.change(password,{target:{value:'test-only-example'}});
 const toggle=screen.getByRole('button',{name:'Show password'});
 fireEvent.click(toggle);expect(password).toHaveAttribute('type','text');expect(password).toHaveValue('test-only-example');
 expect(screen.getByRole('button',{name:'Hide password'})).toHaveAttribute('aria-pressed','true');
 fireEvent.click(screen.getByRole('button',{name:'Hide password'}));expect(password).toHaveAttribute('type','password');
});
it('keeps one focusable main around password recovery before and after a request',async()=>{
 render(<MemoryRouter><ForgotPasswordPage/></MemoryRouter>);
 const main=screen.getByRole('main');expect(screen.getAllByRole('main')).toHaveLength(1);expect(main).toHaveAttribute('tabindex','-1');
 fireEvent.change(within(main).getByRole('textbox'),{target:{value:'learner@example.com'}});fireEvent.click(within(main).getByRole('button',{name:'Send Reset Link'}));
 await screen.findByRole('heading',{name:'Check your email'});expect(screen.getAllByRole('main')).toHaveLength(1);expect(screen.getByRole('main')).toBe(main);
 expect(state.resetPassword).toHaveBeenCalledTimes(1);
});
it.each([false,true])('owns a main landmark with recovery session available=%s',async available=>{
 state.getUser.mockResolvedValue({data:{user:available?{id:'learner',email:'learner@example.com'}:null},error:null});
 render(<MemoryRouter><ResetPasswordPage/></MemoryRouter>);
 await screen.findByRole('heading',{name:available?'Set new password':'Invalid Reset Link'});
 expect(screen.getAllByRole('main')).toHaveLength(1);expect(screen.getByRole('main')).toHaveAttribute('tabindex','-1');
});
it.each([['recovery',ForgotPasswordPage],['reset',ResetPasswordPage]] as const)('does not nest main landmarks for the restricted demo %s page',(_name,Page)=>{
 state.demoBlocked=true;render(<MemoryRouter><Page/></MemoryRouter>);
 expect(screen.getAllByRole('main')).toHaveLength(1);expect(screen.getByRole('main')).toHaveAttribute('tabindex','-1');expect(state.getUser).not.toHaveBeenCalled();
});
it('provides one focusable main and a recovery link on the not-found route',()=>{
 const log=vi.spyOn(console,'error').mockImplementation(()=>undefined);
 try{render(<MemoryRouter initialEntries={['/missing-page']}><NotFound/></MemoryRouter>);
  const main=screen.getByRole('main');expect(screen.getAllByRole('main')).toHaveLength(1);expect(main).toHaveAttribute('tabindex','-1');
  expect(within(main).getByRole('heading',{name:'Page Not Found'})).toBeInTheDocument();expect(within(main).getByRole('link',{name:'Back to Home'})).toHaveAttribute('href','/');
 }finally{log.mockRestore();}
});
it('labels registration fields and keeps centre approval claims conditional',()=>{
 render(<MemoryRouter><RegisterPage/></MemoryRouter>);
 expect(screen.getAllByRole('main')).toHaveLength(1);expect(screen.getByRole('main')).toHaveAttribute('tabindex','-1');
 expect(screen.queryByText('OTHM, QUALIFI & IAB accredited')).toBeNull();
 fireEvent.click(screen.getByRole('button',{name:/Continue/}));
 expect(screen.getAllByRole('main')).toHaveLength(1);
 expect(screen.getByLabelText('Full Name *')).toHaveAttribute('autocomplete','name');
 expect(screen.getByLabelText('Email *')).toHaveAttribute('autocomplete','email');
 expect(screen.getByLabelText('Phone',{exact:true})).toHaveAttribute('autocomplete','tel');
 expect(screen.getByLabelText('Password *')).toHaveAttribute('autocomplete','new-password');
 fireEvent.click(screen.getByRole('button',{name:'Show password'}));
 expect(screen.getByLabelText('Password *')).toHaveAttribute('type','text');
});
