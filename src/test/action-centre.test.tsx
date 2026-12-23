import {afterEach,expect,it,vi} from 'vitest';
import {cleanup,fireEvent,render,screen} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import {internalTaskPath} from '@/lib/internalTaskPath';
import ActionCentre from '@/pages/actions/ActionCentre';
const mock=vi.hoisted(()=>({read:vi.fn(),update:vi.fn()}));
vi.mock('@/contexts/AuthContext',()=>({useAuth:()=>({user:{id:'account',tenantId:'centre',role:'lecturer'}})}));
vi.mock('@/components/layout/DashboardLayout',()=>({default:({children}:{children:React.ReactNode})=>children}));
vi.mock('@/lib/db',()=>({db:{from:()=>{
 const q={eq:()=>q,select:()=>q,in:()=>q,order:()=>q,limit:mock.read,update:()=>q,single:mock.update};
 return q;
}}}));
afterEach(()=>{cleanup();vi.resetAllMocks()});
it('never reports empty on error and requires an exact completion receipt',async()=>{
 mock.read.mockResolvedValueOnce({error:{}}).mockResolvedValueOnce({data:[{id:'a',title:'Review',priority:'high'}]}).mockResolvedValueOnce({data:[]});
 mock.update.mockResolvedValueOnce({data:{id:'wrong',status:'done'}}).mockResolvedValueOnce({data:{id:'a',status:'done'}});
 render(<MemoryRouter><ActionCentre/></MemoryRouter>);
 await screen.findByRole('alert');
 expect(screen.queryByText('No outstanding actions.')).toBeNull();
 fireEvent.click(screen.getByText('Refresh'));
 fireEvent.click(await screen.findByText('Done'));
 await screen.findByText(/Completion was not confirmed/);
 fireEvent.click(screen.getByText('Done'));
 await screen.findByText('No outstanding actions.');
});
it('allows only local action destinations',()=>{
 for(const url of ['//outside.example','https://outside.example','/..//outside','/\\outside','javascript:void(0)'])expect(internalTaskPath(url)).toBeNull();
 expect(internalTaskPath('/actions?view=open')).toBe('/actions?view=open');
});
