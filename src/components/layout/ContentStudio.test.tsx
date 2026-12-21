import {render,screen,fireEvent,waitFor,cleanup} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import {afterEach,beforeEach,describe,it,expect,vi} from 'vitest';
import ContentStudio from './ContentStudio';
const mock=vi.hoisted(()=>({rpc:vi.fn(),download:vi.fn()}));
vi.mock('@/lib/db',()=>({db:{rpc:mock.rpc}}));
const item={id:'item',title:'Practice lesson',stage:'Approved',revision:6,mine:true};
const row={...item,body:'Approved teaching instructions',history:[{revision:6,stage:'Approved',feedback:'Reviewed objectives',at:'2026-12-20T12:00:00Z',baseline:false}]};
let fresh:typeof row|null;
beforeEach(()=>{
 fresh=row;mock.rpc.mockReset();mock.download.mockReset();
 mock.rpc.mockImplementation(async(_name:string,args:Record<string,unknown>)=>{
  if(args.p_action==='modules')return {data:{modules:[{id:'module-a',code:'A',title:'Module A'}]},error:null};
  if(args.p_action==='view')return {data:{admin:false,manager:false,members:[],items:[item]},error:null};
  if(args.p_action==='read')return fresh?{data:fresh,error:null}:{data:null,error:{code:'42501'}};
  throw Error('Unexpected RPC action');
 });
 const NativeURL=URL;
 vi.stubGlobal('URL',class extends NativeURL {
  static createObjectURL=vi.fn(()=> 'blob:approved-test');
  static revokeObjectURL=vi.fn();
 });
 vi.spyOn(HTMLAnchorElement.prototype,'click').mockImplementation(mock.download);
});
afterEach(()=>{cleanup();vi.restoreAllMocks();vi.unstubAllGlobals();});
async function open(){
 render(<MemoryRouter><ContentStudio role="lecturer"/></MemoryRouter>);
 fireEvent.click(screen.getByRole('button',{name:'Course Content Creator'}));
 fireEvent.change(await screen.findByLabelText('Course module'),{target:{value:'module-a'}});
 fireEvent.click(await screen.findByRole('button',{name:/Practice lesson/}));
 await screen.findByRole('button',{name:'Download approved text'});
}
describe('Course Content Creator approved export',()=>{
 it('rechecks the approved revision and includes handover provenance',async()=>{
  await open();
  fireEvent.click(screen.getByRole('button',{name:'Download approved text'}));
  await screen.findByText('Approved version downloaded for internal handover only.');
  expect(mock.rpc.mock.calls.filter(([,a])=>a.p_action==='read')).toHaveLength(2);
  expect(mock.rpc).toHaveBeenLastCalledWith('uni_course_studio',expect.objectContaining({p_action:'read',p_id:'item',p_module:'module-a',p_role:'lecturer'}));
  expect(URL.createObjectURL).toHaveBeenCalledOnce();
  expect(mock.download).toHaveBeenCalledOnce();
 });
 it('refuses export after access is revoked',async()=>{
  await open();fresh=null;
  fireEvent.click(screen.getByRole('button',{name:'Download approved text'}));
  await screen.findByText(/Download not authorised or unavailable/);
  expect(mock.download).not.toHaveBeenCalled();
  expect(URL.createObjectURL).not.toHaveBeenCalled();
  await waitFor(()=>expect(screen.queryByText('Approved teaching instructions')).not.toBeInTheDocument());
 });
 it('does not export a changed revision',async()=>{
  await open();fresh={...row,revision:7};
  fireEvent.click(screen.getByRole('button',{name:'Download approved text'}));
  await screen.findByText('Approval or revision has changed. Refresh before downloading.');
  expect(mock.download).not.toHaveBeenCalled();
 });
});
