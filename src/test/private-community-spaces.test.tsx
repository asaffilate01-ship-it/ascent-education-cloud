import {afterEach,expect,it,vi} from 'vitest';
import {cleanup,fireEvent,render,screen,within} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import {QueryClient,QueryClientProvider} from '@tanstack/react-query';
import {readCommunitySnapshot,verifyCommunityAction,type CommunityScope} from '@/lib/learning/communitySpace';
import {communityPrompts} from '@/lib/learning/communityPrompts';
import {januaryPackLessons} from '@/lib/learning/januaryTeachingPack';
const id=(n:number)=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const mocks=vi.hoisted(()=>({rpc:vi.fn(),user:{id:'',tenantId:'',role:'student',roles:['student']}}));
vi.mock('@/contexts/AuthContext',()=>({useAuth:()=>({user:mocks.user,loading:false})}));
vi.mock('@/lib/db',()=>({db:{rpc:(...args:unknown[])=>mocks.rpc(...args)}}));
vi.mock('@/components/layout/DashboardLayout',()=>({default:({children}:{children:React.ReactNode})=><main>{children}</main>}));
import ForumPage from '@/pages/forums/ForumPage';
import CommunityPromptPicker from '@/components/learning/CommunityPromptPicker';
const scope:CommunityScope={tenantId:id(1),actorId:id(2),role:'student'};
const space={id:id(3),title:'Computing',code:'C1'};
const topic={id:id(4),title:'Algorithms',content:'Explain a worked example',created_at:'2026-12-13T10:00:00Z',is_pinned:false,is_locked:false,moderation_status:'approved',mine:false,reply_count:0};
const snapshot=()=>({contract:'uni-community.v1',tenant_id:scope.tenantId,actor_id:scope.actorId,role:scope.role,module_id:space.id,thread_id:null,enabled:true,can_moderate:false,spaces:[space],topics:[topic],selected:null,replies:[]});
afterEach(()=>{cleanup();vi.clearAllMocks();});
it('rejects wrong scope, duplicate records, unpublished foreign topics and invalid receipts',()=>{
 expect(readCommunitySnapshot(snapshot(),scope,space.id,null).topics).toHaveLength(1);
 for(const x of [{...snapshot(),tenant_id:id(9)},{...snapshot(),actor_id:id(9)},{...snapshot(),module_id:id(9)},{...snapshot(),topics:[topic,topic]},{...snapshot(),topics:[{...topic,moderation_status:'pending'}]},{...snapshot(),enabled:false},{...snapshot(),can_moderate:true}])expect(()=>readCommunitySnapshot(x,scope,space.id,null)).toThrow();
 const receipt={contract:'uni-community-action.v1',tenant_id:scope.tenantId,actor_id:scope.actorId,module_id:space.id,action:'post',id:topic.id,moderation_status:'pending'};
 expect(verifyCommunityAction(receipt,scope,space.id,'post',topic.id)).toBe('pending');
 expect(()=>verifyCommunityAction({...receipt,id:id(9)},scope,space.id,'post',topic.id)).toThrow();
});
function mount(){
 const client=new QueryClient({defaultOptions:{queries:{retry:false}}});
 mocks.user={id:scope.actorId,tenantId:scope.tenantId,role:'student',roles:['student']};
 return render(<QueryClientProvider client={client}><MemoryRouter initialEntries={['/student/forums?module='+space.id]}><ForumPage/></MemoryRouter></QueryClientProvider>);
}
it('shows only the released module space and no write controls when the gate is disabled',async()=>{
 mocks.rpc.mockResolvedValue({data:{...snapshot(),enabled:false,topics:[]},error:null});mount();
 expect(await screen.findByText(/Module discussion is not enabled/)).toBeInTheDocument();
 expect(screen.queryByRole('button',{name:'Submit topic for review'})).toBeNull();
 expect(screen.queryByText('Algorithms')).toBeNull();
 expect(mocks.rpc).toHaveBeenCalledWith('get_uni_community_space',{t:scope.tenantId,r:'student',m:space.id,thread:null});
 expect(mocks.rpc.mock.calls.every(([name])=>name==='get_uni_community_space')).toBe(true);
});
it('fails closed on missing RPC and does not display legacy content or writes',async()=>{
 mocks.rpc.mockResolvedValue({data:null,error:{message:'Not installed'}});mount();
 expect(await screen.findByText('Community service unavailable')).toBeInTheDocument();
 expect(screen.queryByRole('button',{name:'Submit topic for review'})).toBeNull();
 expect(screen.getByRole('link',{name:'Contact the centre privately'})).toHaveAttribute('href','/student/support');
});
it('keeps staff prompt notes separate from the editable topic body',()=>{
 expect(januaryPackLessons).toHaveLength(62);
 expect(communityPrompts).toHaveLength(januaryPackLessons.length);
 expect(new Set(communityPrompts.map(p=>p.lessonId)).size).toBe(januaryPackLessons.length);
 expect(communityPrompts.map(p=>p.lessonId).sort()).toEqual(januaryPackLessons.map(l=>l.id).sort());
 for(const p of communityPrompts){expect(januaryPackLessons.some(l=>l.id===p.lessonId)).toBe(true);expect(p.prompt).not.toContain(p.tutorReview);}
 const use=vi.fn();render(<CommunityPromptPicker onUse={use}/>);
 fireEvent.click(screen.getByText(/Original tutor discussion starters/));
 fireEvent.change(screen.getByLabelText('Discussion starter'),{target:{value:'tech-rag'}});
 const preview=screen.getByRole('article',{name:'Discussion starter preview'});
 const p=communityPrompts.find(x=>x.lessonId==='tech-rag')!;
 expect(use).not.toHaveBeenCalled();
 fireEvent.click(within(preview).getByRole('button',{name:'Use as editable topic draft'}));
 expect(use).toHaveBeenCalledExactlyOnceWith(p.title,p.prompt);
});

it('filters discussion drafts by area and proposed week and clears a stale selection',()=>{
 const use=vi.fn();render(<CommunityPromptPicker onUse={use}/>);
 fireEvent.click(screen.getByText(/Original tutor discussion starters/));
 fireEvent.change(screen.getByLabelText('Discussion study area'),{target:{value:'ielts'}});
 fireEvent.change(screen.getByLabelText('Discussion teaching week'),{target:{value:'4'}});
 fireEvent.change(screen.getByLabelText('Find discussion activities'),{target:{value:'jan-ielts-task1-general'}});
 const select=screen.getByLabelText('Discussion starter');
 expect(within(select).getAllByRole('option')).toHaveLength(2);
 fireEvent.change(select,{target:{value:'jan-ielts-task1-general'}});
 expect(screen.getByRole('article',{name:'Discussion starter preview'})).toBeInTheDocument();
 fireEvent.change(screen.getByLabelText('Discussion teaching week'),{target:{value:'5'}});
 expect(select).toHaveValue('');expect(screen.queryByRole('article',{name:'Discussion starter preview'})).toBeNull();
 expect(screen.getByText('No discussion matches these filters. Try another topic or week.')).toBeInTheDocument();
 fireEvent.click(screen.getByRole('button',{name:'Clear discussion filters'}));
 expect(within(select).getAllByRole('option')).toHaveLength(63);
 expect(use).not.toHaveBeenCalled();
});
