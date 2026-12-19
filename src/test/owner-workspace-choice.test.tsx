import {afterEach, expect, it, vi} from 'vitest';
import {cleanup,fireEvent,render,screen} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import RoleGuard from '@/components/RoleGuard';
const context=vi.hoisted(()=>({user:{id:'owner',role:'superadmin',roles:['superadmin'],tenantId:'one'},setRole:vi.fn()}));
vi.mock('@/contexts/AuthContext',()=>({useAuth:()=>context,ROLE_HOME:{superadmin:'/landlord',admissions_admin:'/admissions'}}));
vi.mock('@/components/auth/RecruitmentVerification',()=>({default:({children}:{children:React.ReactNode})=><div>{children}</div>}));
function mount(){
 return render(<MemoryRouter initialEntries={['/admissions/agent-referrals']}><RoleGuard allowed={['admissions_admin','centre_director','superadmin']}><div>Private review</div></RoleGuard></MemoryRouter>);
}
afterEach(()=>{cleanup();context.user.roles=['superadmin'];context.setRole.mockReset()});
it('never assumes the owner is an admissions operator',()=>{
 mount();
 expect(screen.queryByText('Private review')).toBeNull();
 expect(screen.queryByRole('button',{name:'Switch to Admissions Admin'})).toBeNull();
 expect(context.setRole).not.toHaveBeenCalled();
});
it('offers an explicit workspace switch for a verified dual assignment',()=>{
 context.user.roles.push('admissions_admin');
 mount();
 fireEvent.click(screen.getByRole('button',{name:'Switch to Admissions Admin'}));
 expect(context.setRole).toHaveBeenCalledWith('admissions_admin');
 expect(screen.queryByText('Private review')).toBeNull();
});
