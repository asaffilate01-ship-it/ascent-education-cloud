import {useState} from 'react';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {render,screen,cleanup,within,fireEvent} from '@testing-library/react';
import {MemoryRouter,Route,Routes} from 'react-router-dom';
import {KNOWN_UNIPATHWAY_ROLES,verifiedRoleMemberships,activeRoleVerified,canUseActiveRole} from '@/lib/roleMembership';

const state=vi.hoisted(()=>({user:{role:'lecturer',roles:['lecturer','assessor']} as any,loading:false}));
vi.mock('@/contexts/AuthContext',()=>({
 useAuth:()=>state,
 ROLE_HOME:{lecturer:'/lecturer',assessor:'/assessor',student:'/student'}
}));
import RoleGuard from '@/components/RoleGuard';
import ProtectedRoute from '@/components/ProtectedRoute';
beforeEach(()=>{state.user={role:'lecturer',roles:['lecturer','assessor']};state.loading=false;});
afterEach(cleanup);
it('uses the verified selected role rather than permitting every secondary membership',()=>{
 const view=render(<MemoryRouter initialEntries={['/assessor']}>
  <Routes>
   <Route path="/assessor" element={<RoleGuard allowed={['assessor']}><p>Assessor assessment records</p></RoleGuard>}/>
   <Route path="/lecturer" element={<p>Lecturer landing</p>}/>
  </Routes>
 </MemoryRouter>);
 expect(screen.getByText('Lecturer landing')).toBeInTheDocument();
 expect(screen.queryByText('Assessor assessment records')).toBeNull();
 view.unmount();
 state.user={role:'assessor',roles:['lecturer','assessor']};
 render(<MemoryRouter initialEntries={['/assessor']}><RoleGuard allowed={['assessor']}><p>Assessor assessment records</p></RoleGuard></MemoryRouter>);
 expect(screen.getByText('Assessor assessment records')).toBeInTheDocument();
});
it('refuses a selected role that is no longer in the verified memberships',()=>{
 state.user={role:'assessor',roles:['lecturer']};
 render(<MemoryRouter><RoleGuard allowed={['assessor']}><p>Restricted</p></RoleGuard></MemoryRouter>);
 expect(screen.getByRole('alert')).toHaveTextContent('could not be verified');
 expect(screen.getAllByRole('main')).toHaveLength(1);expect(within(screen.getByRole('main')).getByRole('alert')).toHaveTextContent('could not be verified');
 expect(screen.queryByText('Restricted')).toBeNull();
});
it.each(['protected','role'])('keeps a focusable main and nested loading status in the %s guard',guard=>{
 state.loading=true;
 const child=<main>Private learning records</main>;
 render(<MemoryRouter>{guard==='protected'?<ProtectedRoute>{child}</ProtectedRoute>:<RoleGuard allowed={['lecturer']}>{child}</RoleGuard>}</MemoryRouter>);
 const main=screen.getByRole('main');expect(screen.getAllByRole('main')).toHaveLength(1);expect(main).toHaveAttribute('tabindex','-1');
 expect(within(main).getByRole('status')).toHaveTextContent('Verifying workspace access');expect(screen.queryByText('Private learning records')).toBeNull();
});
it('preserves a main landmark when an unavailable role cannot redirect to another home',()=>{
 render(<MemoryRouter initialEntries={['/lecturer']}><RoleGuard allowed={['assessor']}><main>Private assessment records</main></RoleGuard></MemoryRouter>);
 const main=screen.getByRole('main');expect(screen.getAllByRole('main')).toHaveLength(1);expect(main).toHaveAttribute('tabindex','-1');
 expect(within(main).getByRole('alert')).toHaveTextContent('not available for the active role');expect(screen.queryByText('Private assessment records')).toBeNull();
});
it('leaves landmark ownership to the authorised child page',()=>{
 render(<MemoryRouter><ProtectedRoute><RoleGuard allowed={['lecturer']}><main>Verified teaching records</main></RoleGuard></ProtectedRoute></MemoryRouter>);
 expect(screen.getAllByRole('main')).toHaveLength(1);expect(screen.getByRole('main')).toHaveTextContent('Verified teaching records');
});
it('never manufactures a student role when memberships are missing or invalid',()=>{
 for(const input of [[],null,[{role:'unknown'}],[{role:null}],[{}]]){
  expect(()=>verifiedRoleMemberships(input)).toThrow();
 }
 expect(verifiedRoleMemberships([{role:'lecturer'},{role:'lecturer'},{role:'assessor'}])).toEqual(['lecturer','assessor']);
 expect(new Set(KNOWN_UNIPATHWAY_ROLES).size).toBe(KNOWN_UNIPATHWAY_ROLES.length);
  expect(verifiedRoleMemberships([{role:'student',tenant_id:'centre-a'},{role:'finance_officer',tenant_id:'centre-b'}],'centre-a')).toEqual(['student']);
  expect(()=>verifiedRoleMemberships([{role:'finance_officer',tenant_id:'centre-b'}],'centre-a')).toThrow();
  expect(()=>verifiedRoleMemberships([{role:'office_admin',tenant_id:null}],'centre-a')).toThrow();
  expect(verifiedRoleMemberships([{role:'superadmin',tenant_id:null}],null)).toEqual(['superadmin']);
  for(const role of ['office_admin','hr_officer','secretary'])expect(KNOWN_UNIPATHWAY_ROLES).toContain(role);
 expect(activeRoleVerified({role:'student',roles:[]})).toBe(false);
 expect(canUseActiveRole({role:'lecturer',roles:['lecturer','assessor']},['assessor'])).toBe(false);
});

it('denies shared protected routes when the active membership is withdrawn',()=>{
 state.user={role:'lecturer',roles:['student']};render(<MemoryRouter><ProtectedRoute><p>Private shared records</p></ProtectedRoute></MemoryRouter>);
 expect(screen.getByRole('alert')).toHaveTextContent('could not be verified');expect(screen.queryByText('Private shared records')).toBeNull();
});
it.each(['protected','role'])('remounts shared %s route state when membership or centre changes',guard=>{
 function Draft(){const [value,setValue]=useState('');return <input aria-label="Private draft" value={value} onChange={e=>setValue(e.target.value)}/>;}
 const tree=()=> <MemoryRouter>{guard==='protected'?<ProtectedRoute><Draft/></ProtectedRoute>:<RoleGuard allowed={['lecturer','assessor']}><Draft/></RoleGuard>}</MemoryRouter>;
 state.user={id:'u',tenantId:'centre-a',role:'lecturer',roles:['lecturer','assessor']};const v=render(tree());
 fireEvent.change(screen.getByLabelText('Private draft'),{target:{value:'old draft'}});state.user={...state.user,role:'assessor'};v.rerender(tree());expect(screen.getByLabelText('Private draft')).toHaveValue('');
 fireEvent.change(screen.getByLabelText('Private draft'),{target:{value:'centre draft'}});state.user={...state.user,tenantId:'centre-b'};v.rerender(tree());expect(screen.getByLabelText('Private draft')).toHaveValue('');
});
