import {render,screen,fireEvent,cleanup,act} from '@testing-library/react';
import {afterEach,beforeEach,describe,it,expect,vi} from 'vitest';
const mocks=vi.hoisted(()=>({roles:['student'],rpc:vi.fn(),rows:vi.fn(),eq:vi.fn()}));
vi.mock('@/contexts/AuthContext',()=>({useAuth:()=>({user:{id:'student-1',tenantId:'tenant-1',role:mocks.roles[0],roles:mocks.roles}})}));
vi.mock('@/components/layout/DashboardLayout',()=>({default:({children}:{children:React.ReactNode})=><main>{children}</main>}));
vi.mock('sonner',()=>({toast:{success:vi.fn(),error:vi.fn()}}));
vi.mock('@/integrations/supabase/client',()=>({supabase:{from:()=>{const chain={select:()=>chain,eq:(...args:unknown[])=>{mocks.eq(...args);return chain;},order:()=>chain,range:(...args:unknown[])=>mocks.rows(...args)};return chain;},rpc:(...args:unknown[])=>mocks.rpc(...args)}}));
import KnowledgeLibrary from '@/pages/knowledge/KnowledgeLibrary';
afterEach(cleanup);beforeEach(()=>{mocks.roles=['student'];mocks.rpc.mockReset();mocks.rows.mockReset();mocks.eq.mockReset();});
describe('Knowledge source search',()=>{
 it('shows exact text and citations without staff publishing controls',async()=>{
  mocks.rpc.mockResolvedValue({data:[{document_id:'doc-1',chunk_index:1,revision:3,title:'Handbook',excerpt:'Use the institutional LMS for support.',source_reference:'POL-2026',rank:1}],error:null});
  render(<KnowledgeLibrary student/>);expect(screen.queryByRole('button',{name:'Save draft'})).not.toBeInTheDocument();
  fireEvent.change(screen.getByRole('textbox',{name:'Search approved materials'}),{target:{value:'support'}});fireEvent.click(screen.getByRole('button',{name:'Search'}));
  expect(await screen.findByText('Use the institutional LMS for support.')).toBeInTheDocument();
  expect(screen.getByText('Revision 3 · Passage 2 · POL-2026')).toBeInTheDocument();
  expect(mocks.rpc).toHaveBeenCalledWith('search_education_chunks',{p_query:'support',p_limit:10});
 });
 it('does not invent an answer when no source matches',async()=>{
  mocks.rpc.mockResolvedValue({data:[],error:null});render(<KnowledgeLibrary student/>);
  fireEvent.change(screen.getByRole('textbox',{name:'Search approved materials'}),{target:{value:'unknown'}});fireEvent.click(screen.getByRole('button',{name:'Search'}));
  expect(await screen.findByRole('status')).toHaveTextContent('No approved source passages matched');
 });
 it('ignores an in-flight search after the learner changes the query',async()=>{
  let resolveSearch:((result:unknown)=>void)|undefined;
  mocks.rpc.mockImplementation(()=>new Promise(resolve=>{resolveSearch=resolve;}));
  render(<KnowledgeLibrary student/>);
  const input=screen.getByRole('textbox',{name:'Search approved materials'});
  fireEvent.change(input,{target:{value:'withdrawn topic'}});
  fireEvent.click(screen.getByRole('button',{name:'Search'}));
  fireEvent.change(input,{target:{value:'new topic'}});
  await act(async()=>{resolveSearch?.({data:[{document_id:'revoked',chunk_index:0,revision:1,title:'Withdrawn document',excerpt:'Do not display',source_reference:'WITHDRAWN',rank:1}],error:null});});
  expect(screen.queryByText('Do not display')).not.toBeInTheDocument();
  expect(screen.queryByRole('status')).not.toBeInTheDocument();
 });
 it('distinguishes search errors from a legitimate zero-result search',async()=>{
  mocks.rpc.mockResolvedValue({data:null,error:{message:'Unavailable'}});
  render(<KnowledgeLibrary student/>);
  fireEvent.change(screen.getByRole('textbox',{name:'Search approved materials'}),{target:{value:'admissions'}});
  fireEvent.click(screen.getByRole('button',{name:'Search'}));
  expect(await screen.findByRole('alert')).toHaveTextContent('Search is unavailable');
  expect(screen.queryByText(/No approved source passages matched/)).not.toBeInTheDocument();
 });

});

it('loads all document pages and filters the review queue',async()=>{mocks.roles=['centre_director'];const docs=Array.from({length:100},(_,n)=>({id:`d-${n}`,tenant_id:'tenant-1',created_by:'author',last_edited_by:'author',reviewed_by:'reviewer',title:`Policy ${n}`,source_text:'Source',content_reference:`REF-${n}`,visibility:'student',approval_status:'approved',content_revision:1}));mocks.rows.mockResolvedValueOnce({data:docs,error:null}).mockResolvedValueOnce({data:[{...docs[0],id:'last',title:'Final draft',approval_status:'draft',visibility:'staff'}],error:null});render(<KnowledgeLibrary/>);await screen.findByText('101 matching documents · 101 in this snapshot');expect(mocks.rows).toHaveBeenLastCalledWith(100,199);expect(mocks.eq).toHaveBeenCalledWith('tenant_id','tenant-1');expect(mocks.eq).toHaveBeenCalledWith('source_type','reviewed_text');fireEvent.change(screen.getByLabelText('Review status'),{target:{value:'draft'}});expect(screen.getByText('Final draft')).toBeInTheDocument();expect(screen.queryByText('Policy 0')).not.toBeInTheDocument();fireEvent.change(screen.getByLabelText('Document audience'),{target:{value:'student'}});expect(screen.getByText('No documents match this review view.')).toBeInTheDocument();});
it('hides partial documents if a later page fails',async()=>{mocks.roles=['centre_director'];mocks.rows.mockResolvedValueOnce({data:Array.from({length:100},(_,n)=>({id:`d-${n}`,title:'Partial document'})),error:null}).mockResolvedValueOnce({data:null,error:{message:'denied'}});render(<KnowledgeLibrary/>);expect(await screen.findByRole('alert')).toHaveTextContent('could not be loaded completely');expect(screen.queryByText('Partial document')).not.toBeInTheDocument();});

it('rejects invalid or duplicate excerpts instead of displaying partial results',async()=>{const row={document_id:'d',chunk_index:0,revision:1,title:'Policy',excerpt:'A source passage',source_reference:'REF',rank:1};mocks.rpc.mockResolvedValue({data:[row,row],error:null});render(<KnowledgeLibrary student/>);fireEvent.change(screen.getByRole('textbox',{name:'Search approved materials'}),{target:{value:'source'}});fireEvent.click(screen.getByRole('button',{name:'Search'}));expect(await screen.findByRole('alert')).toHaveTextContent('Search is unavailable');expect(screen.queryByText('A source passage')).toBeNull();});
it('does not expose a dormant management membership in the student workspace',()=>{mocks.roles=['student','centre_director'];render(<KnowledgeLibrary/>);expect(screen.getByRole('alert')).toHaveTextContent('verified active');expect(screen.queryByRole('button',{name:'Save draft'})).toBeNull();expect(mocks.rows).not.toHaveBeenCalled();});
