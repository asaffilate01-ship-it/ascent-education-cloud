import {useCallback,useRef,useState} from 'react';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {cleanup,fireEvent,render,screen,waitFor} from '@testing-library/react';
import LearningMutationForm from '@/components/tuition/LearningMutationForm';
import {LearningWriteContext} from '@/contexts/LearningWriteContext';
import {LearningInputIssue,type LearningSaveReceipt,type LearningSaveRequest} from '@/lib/learning/learningSave';

const mock=vi.hoisted(()=>({rows:[] as Record<string,unknown>[],error:null as unknown,rpc:vi.fn(),confirmed:vi.fn(),saved:vi.fn(),current:true,prepare:vi.fn()}));
vi.mock('@/lib/db',()=>({db:{rpc:mock.rpc,from:()=>{const q={select:()=>q,eq:()=>q,limit:async()=>({data:mock.rows,error:mock.error})};return q;}}}));
const id='00000000-0000-4000-8000-000000000001',task='00000000-0000-4000-8000-000000000002';
const response='My original independent explanation.';
const request=(form:FormData):LearningSaveRequest=>({kind:'attempt',table:'unipathway_learning_attempts',filters:{id,task_id:task},expected:{task_id:task,response:String(form.get('answer')),help_requested:false},rpc:'submit_unipathway_learning_attempt',args:{p_id:id,p_task:task,p_response:String(form.get('answer')),p_help:false}});
function Harness(){
 const [writing,setWriting]=useState(false),[receipt,setReceipt]=useState<LearningSaveReceipt|null>(null);const held=useRef(false);
 const acquire=useCallback(()=>{if(held.current)return false;held.current=true;setWriting(true);return true;},[]);
 const release=useCallback(()=>{held.current=false;setWriting(false);},[]);
 return <LearningWriteContext.Provider value={{writing,acquire,release,current:()=>mock.current,confirmed:value=>{mock.confirmed(value);setReceipt(value);}}}>
  <button disabled={writing}>Change learning plan</button>{receipt&&<p role="status">Confirmed {receipt.id}</p>}
  <LearningMutationForm label="Send practice" prepare={mock.prepare} onSaved={mock.saved}><label>Practice answer<textarea name="answer" defaultValue={response}/></label></LearningMutationForm>
 </LearningWriteContext.Provider>;
}
beforeEach(()=>{mock.rows=[];mock.error=null;mock.current=true;mock.rpc.mockReset();mock.rpc.mockResolvedValue({data:id});mock.confirmed.mockClear();mock.saved.mockClear();mock.prepare.mockReset();mock.prepare.mockImplementation(request);});
afterEach(()=>{cleanup();vi.restoreAllMocks();});

it('keeps an uncertain save locked and confirms it later using only a receipt read',async()=>{
 render(<Harness/>);fireEvent.click(screen.getByRole('button',{name:'Send practice'}));
 await screen.findByRole('region',{name:'Unconfirmed learning save'});
 expect(screen.getByLabelText('Practice answer')).toBeDisabled();expect(screen.getByRole('button',{name:'Change learning plan'})).toBeDisabled();
 expect(mock.rpc).toHaveBeenCalledOnce();
 fireEvent.click(screen.getByRole('button',{name:'Check recorded status'}));
 await waitFor(()=>expect(screen.getByRole('alert')).toHaveTextContent('No matching receipt is visible yet'));
 expect(mock.rpc).toHaveBeenCalledOnce();expect(mock.saved).not.toHaveBeenCalled();
 mock.rows=[{id,task_id:task,response,help_requested:false}];
 fireEvent.click(screen.getByRole('button',{name:'Check recorded status'}));
 await screen.findByText('Confirmed '+id);
 expect(mock.rpc).toHaveBeenCalledOnce();expect(mock.saved).toHaveBeenCalledOnce();
 expect(screen.getByRole('button',{name:'Change learning plan'})).toBeEnabled();
});

it('uses the same UUID and frozen original payload after a missing or conflicting receipt',async()=>{
 render(<Harness/>);fireEvent.click(screen.getByRole('button',{name:'Send practice'}));
 await screen.findByRole('region',{name:'Unconfirmed learning save'});
 mock.rows=[{id,task_id:task,response:'A different record',help_requested:false}];
 fireEvent.click(screen.getByRole('button',{name:'Retry same request'}));
 await waitFor(()=>expect(screen.getByRole('alert')).toHaveTextContent('do not match'));
 expect(mock.rpc).toHaveBeenCalledOnce();expect(mock.saved).not.toHaveBeenCalled();
 mock.rows=[];
 // Even a programmatic change to the disabled DOM cannot alter the frozen request.
 fireEvent.change(screen.getByLabelText('Practice answer'),{target:{value:'Later unsent text'}});
 mock.rpc.mockImplementation(async()=>{mock.rows=[{id,task_id:task,response,help_requested:false}];return {data:id};});
 fireEvent.click(screen.getByRole('button',{name:'Retry same request'}));
 await screen.findByText('Confirmed '+id);
 expect(mock.rpc).toHaveBeenCalledTimes(2);expect(mock.rpc.mock.calls[1]).toEqual(mock.rpc.mock.calls[0]);
 expect(mock.prepare).toHaveBeenCalledOnce();
});

it('leaves entries editable after invalid input or a failed read before any write',async()=>{
 mock.prepare.mockImplementation(()=>{throw new LearningInputIssue('Explain your reasoning first.');});
 render(<Harness/>);fireEvent.click(screen.getByRole('button',{name:'Send practice'}));
 await screen.findByText('Explain your reasoning first.');
 expect(screen.getByLabelText('Practice answer')).toBeEnabled();expect(screen.getByRole('button',{name:'Change learning plan'})).toBeEnabled();
 expect(mock.rpc).not.toHaveBeenCalled();
 mock.prepare.mockImplementation(request);mock.error={message:'Network unavailable'};
 fireEvent.click(screen.getByRole('button',{name:'Send practice'}));
 await screen.findByText(/recorded state could not be checked/);
 expect(screen.queryByRole('region',{name:'Unconfirmed learning save'})).toBeNull();expect(mock.rpc).not.toHaveBeenCalled();
 expect(screen.getByLabelText('Practice answer')).toHaveValue(response);expect(screen.getByLabelText('Practice answer')).toBeEnabled();
});

it('serializes repeated clicks while a save is in flight',async()=>{
 let settle:()=>void=()=>{};mock.rpc.mockImplementation(()=>new Promise(resolve=>{settle=()=>resolve({data:id});}));
 render(<Harness/>);const button=screen.getByRole('button',{name:'Send practice'});
 fireEvent.click(button);fireEvent.click(button);
 await waitFor(()=>expect(mock.rpc).toHaveBeenCalledOnce());
 const before=new Event('beforeunload',{cancelable:true});window.dispatchEvent(before);expect(before.defaultPrevented).toBe(true);
 mock.rows=[{id,task_id:task,response,help_requested:false}];settle();
 await screen.findByText('Confirmed '+id);expect(mock.rpc).toHaveBeenCalledOnce();
});

it('keeps the original request locked when a retry loses its curriculum preflight',async()=>{
 let available=true;
 mock.prepare.mockImplementation((form:FormData)=>({...request(form),beforeSend:async()=>{if(!available)throw new LearningInputIssue('The objective changed.');}}));
 render(<Harness/>);fireEvent.click(screen.getByRole('button',{name:'Send practice'}));
 await screen.findByRole('region',{name:'Unconfirmed learning save'});available=false;
 fireEvent.click(screen.getByRole('button',{name:'Retry same request'}));
 await waitFor(()=>expect(screen.getByRole('button',{name:'Retry same request'})).toBeEnabled());
 expect(screen.getByRole('region',{name:'Unconfirmed learning save'})).toHaveTextContent(id);
 expect(screen.getByLabelText('Practice answer')).toBeDisabled();expect(screen.getByRole('button',{name:'Change learning plan'})).toBeDisabled();
 expect(mock.rpc).toHaveBeenCalledOnce();expect(mock.prepare).toHaveBeenCalledOnce();
 // A saved receipt can still reconcile safely when the source has changed.
 mock.rows=[{id,task_id:task,response,help_requested:false}];fireEvent.click(screen.getByRole('button',{name:'Check recorded status'}));
 await screen.findByText('Confirmed '+id);expect(mock.rpc).toHaveBeenCalledOnce();
});

it('does not publish a late receipt after the originating form unmounts',async()=>{
 let settle:()=>void=()=>{};mock.rpc.mockImplementation(()=>new Promise(resolve=>{settle=()=>resolve({data:id});}));
 const view=render(<Harness/>);fireEvent.click(screen.getByRole('button',{name:'Send practice'}));
 await waitFor(()=>expect(mock.rpc).toHaveBeenCalledOnce());view.unmount();
 mock.rows=[{id,task_id:task,response,help_requested:false}];settle();
 await Promise.resolve();await Promise.resolve();
 expect(mock.confirmed).not.toHaveBeenCalled();expect(mock.saved).not.toHaveBeenCalled();
});

it('warns before closing an unresolved request and removes the warning after confirmation',async()=>{
 render(<Harness/>);fireEvent.click(screen.getByRole('button',{name:'Send practice'}));
 await screen.findByRole('region',{name:'Unconfirmed learning save'});
 const event=new Event('beforeunload',{cancelable:true});window.dispatchEvent(event);expect(event.defaultPrevented).toBe(true);
 mock.rows=[{id,task_id:task,response,help_requested:false}];fireEvent.click(screen.getByRole('button',{name:'Check recorded status'}));
 await screen.findByText('Confirmed '+id);
 const after=new Event('beforeunload',{cancelable:true});window.dispatchEvent(after);expect(after.defaultPrevented).toBe(false);
});
