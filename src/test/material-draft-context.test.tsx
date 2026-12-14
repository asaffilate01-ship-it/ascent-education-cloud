import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {cleanup,fireEvent,render,screen,waitFor} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
const mock=vi.hoisted(()=>({user:{id:'lecturer',tenantId:'centre',role:'lecturer',roles:['lecturer']},query:vi.fn(),rpc:vi.fn(),upload:vi.fn(),remove:vi.fn(),receipt:null as Record<string,unknown>|null,failInsert:false,records:{} as Record<string,Record<string,unknown>[]>}));
vi.mock('@/contexts/AuthContext',()=>({useAuth:()=>({user:mock.user})}));
vi.mock('@/components/layout/DashboardLayout',()=>({default:({children}:{children:React.ReactNode})=><main>{children}</main>}));
vi.mock('@/components/assessment/ModuleJourney',()=>({default:()=>null}));
vi.mock('@/components/learning/JanuaryWorksheetLibrary',()=>({default:()=>null}));
vi.mock('@/components/learning/MaterialRightsPanel',()=>({default:()=>null}));
vi.mock('@/lib/learning/offlineSync',()=>({downloadPrivateMaterial:vi.fn()}));
vi.mock('@/lib/db',()=>({db:{from:mock.query,rpc:mock.rpc}}));
vi.mock('@/integrations/supabase/client',()=>({supabase:{rpc:mock.rpc,storage:{from:()=>({upload:mock.upload,remove:mock.remove,createSignedUrl:vi.fn()})}}}));
beforeEach(()=>{
 vi.stubEnv('VITE_UNIPATHWAY_CLASS_RELEASE_ENABLED','true');
 vi.stubEnv('VITE_UNIPATHWAY_COURSE_REGISTRY_ENABLED','false');
 vi.clearAllMocks();
 mock.receipt=null;mock.failInsert=false;
 mock.records={modules:[{id:'m1',title:'Maths',lecturer_id:'lecturer',tenant_id:'centre',programme_id:'p1'},{id:'m2',title:'Science',lecturer_id:'lecturer',tenant_id:'centre',programme_id:'p1'}],live_class_sessions:[{id:'c1',module_id:'m1',title:'Maths class',ends_at:'2027-01-04T12:00:00Z',status:'scheduled'},{id:'c2',module_id:'m2',title:'Science class',ends_at:'2027-01-05T12:00:00Z',status:'scheduled'}],unipathway_module_materials:[]};
 mock.upload.mockResolvedValue({data:{},error:null});mock.remove.mockResolvedValue({error:null});
 mock.query.mockImplementation((table:string)=>{
  let rows=mock.records[table]||[];
  const q={
   select:()=>q,eq:(key:string,value:unknown)=>{rows=rows.filter(x=>x[key]===value||!Object.hasOwn(x,key));return q;},
   in:(key:string,values:unknown[])=>{rows=rows.filter(x=>values.includes(x[key]));return q;},
   order:()=>q,range:async()=>({data:rows,error:null}),
   limit:async()=>({data:mock.receipt?[mock.receipt]:[],error:null}),
   insert:(record:Record<string,unknown>)=>{mock.receipt={...record};return q;},
   single:async()=>mock.failInsert?{data:null,error:{message:'Lost response'}}:{data:mock.receipt,error:null},
  };return q;
 });
});
afterEach(()=>{cleanup();vi.unstubAllEnvs();vi.restoreAllMocks();});
async function mount(){
 // Fresh module evaluation reads the explicit test-only release gate.
 vi.resetModules();
 const {default:ModuleMaterials}=await import('@/pages/learning/ModuleMaterials');
 render(<MemoryRouter initialEntries={['/lecturer/materials']}><ModuleMaterials/></MemoryRouter>);
 await waitFor(()=>expect(screen.getByRole('combobox',{name:'Your module'})).toBeEnabled());
}
function chooseDraft(){
 fireEvent.change(screen.getByLabelText('Your module'),{target:{value:'m1'}});
 fireEvent.change(screen.getByLabelText('Link to an individual class'),{target:{value:'c1'}});
 fireEvent.change(screen.getByLabelText('Title'),{target:{value:'Notes'}});
 fireEvent.change(screen.getByLabelText('Private file (25 MB maximum)'),{target:{files:[new File(['notes'],'notes.txt',{type:'text/plain'})]}});
 fireEvent.click(screen.getByRole('checkbox',{name:'Confirm teaching material distribution rights'}));
}
it('resets the unsaved file, class and rights on confirmed module change',async()=>{
 await mount();chooseDraft();
 expect(screen.getByRole('button',{name:'Save secure draft'})).toBeEnabled();
 const confirm=vi.spyOn(window,'confirm').mockReturnValue(false);
 fireEvent.change(screen.getByLabelText('Your module'),{target:{value:'m2'}});
 expect(screen.getByLabelText('Your module')).toHaveValue('m1');
 confirm.mockReturnValue(true);
 fireEvent.change(screen.getByLabelText('Your module'),{target:{value:'m2'}});
 expect(screen.getByLabelText('Title')).toHaveValue('');
 expect(screen.getByLabelText('Link to an individual class')).toHaveValue('');
 expect(screen.getByRole('checkbox',{name:'Confirm teaching material distribution rights'})).not.toBeChecked();
 expect(screen.getByRole('button',{name:'Save secure draft'})).toBeDisabled();
 expect(mock.upload).not.toHaveBeenCalled();
});
it('does not delete a possibly committed file after a lost insert response, and verifies the exact draft',async()=>{
 await mount();chooseDraft();mock.failInsert=true;
 fireEvent.click(screen.getByRole('button',{name:'Save secure draft'}));
 expect(await screen.findByRole('heading',{name:'Previous draft save is unconfirmed'})).toBeInTheDocument();
 await waitFor(()=>expect(screen.getByRole('button',{name:'Verify previous draft save'})).toBeEnabled());
 expect(mock.upload).toHaveBeenCalledTimes(1);
 expect(mock.remove).not.toHaveBeenCalled();
 expect(screen.getByRole('button',{name:'Save secure draft'})).toBeDisabled();
 fireEvent.click(screen.getByRole('button',{name:'Verify previous draft save'}));
 await waitFor(()=>expect(screen.queryByRole('heading',{name:'Previous draft save is unconfirmed'})).toBeNull());
 expect(mock.upload).toHaveBeenCalledTimes(1);expect(mock.remove).not.toHaveBeenCalled();
 expect(screen.getByLabelText('Title')).toHaveValue('');
});
