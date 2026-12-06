import {render,screen,fireEvent,waitFor,cleanup} from '@testing-library/react';import {MemoryRouter,useLocation,useNavigate} from 'react-router-dom';import {it,expect,vi,beforeEach,afterEach} from 'vitest';import {iqaWorkspaceAllowed,independentReviewAllowed,reviewRubricComplete,confirmedIqaAction} from '@/lib/assessment/iqaReviewSafety';import QualityAssessmentApproval from '@/pages/qa/QualityAssessmentApproval';
const state=vi.hoisted(()=>({user:{id:'qa',tenantId:'centre',role:'iqa_officer',roles:['iqa_officer']},rpc:vi.fn(),error:vi.fn(),status:'human_marked',revision:2}));
vi.mock('@/contexts/AuthContext',()=>({useAuth:()=>({user:state.user})}));vi.mock('@/components/layout/DashboardLayout',()=>({default:({children}:any)=><main>{children}</main>}));vi.mock('@/components/assessment/CourseworkFiles',()=>({default:()=>null}));vi.mock('sonner',()=>({toast:{success:vi.fn(),error:state.error}}));
vi.mock('@/lib/db',()=>({db:{rpc:state.rpc,from:(table:string)=>{const tables:any={unipathway_assessment_allocations:[{tenant_id:'centre',attempt_id:'attempt',qa_reviewer_id:'qa',marker_id:'marker'},{tenant_id:'centre',attempt_id:'done',qa_reviewer_id:'qa',marker_id:'marker'}],unipathway_assessment_attempts:[{tenant_id:'centre',id:'attempt',student_id:'student',brief_id:'brief',status:state.status,attempt_no:1,evidence_text:'Submitted learner evidence',submitted_at:'2026-10-26T09:00:00Z'},{tenant_id:'centre',id:'done',student_id:'student2',brief_id:'brief',status:'released',attempt_no:1}],unipathway_assessment_briefs:[{tenant_id:'centre',id:'brief',title:'Writing assessment',lecturer_id:'lecturer',policy_reference:'Policy'}],unipathway_assessment_human_marks:[{tenant_id:'centre',attempt_id:'attempt',marker_id:'marker',revision:state.revision,criteria_scores:['LO1','LO2'].map(code=>({code,points:40,reason:'Reasoned judgement',evidence:'Submitted text, lines 1–1',missing:'None'})),raw_score:80,penalty_points:0,adjusted_score:80,feedback:'Individual feedback'}],unipathway_assessment_criteria:['LO1','LO2'].map(code=>({tenant_id:'centre',id:code,brief_id:'brief',criterion_code:code,max_points:50,learning_outcome:'Explain the method',criterion_description:'Compare examples',scoring_guidance:'Use relevant evidence'})),unipathway_assessment_quality_decisions:state.status==='qa_approved'?[{tenant_id:'centre',attempt_id:'attempt',reviewer_id:'qa',mark_revision:state.revision,decision:'approved',rationale:'Approved evidence'}]:[],unipathway_assessment_released_results:[]};const q:any={then:(resolve:any)=>Promise.resolve({data:state.user.id==='qa'?tables[table]||[]:[],error:null}).then(resolve)};for(const key of ['select','eq','in','order','limit','range'])q[key]=()=>q;return q;}}}));
beforeEach(()=>{state.user={id:'qa',tenantId:'centre',role:'iqa_officer',roles:['iqa_officer']};state.status='human_marked';state.revision=2;state.rpc.mockReset().mockResolvedValue({error:null});state.error.mockReset();vi.spyOn(window,'confirm').mockReturnValue(true);});afterEach(()=>{cleanup();vi.restoreAllMocks();});
function QueueLocation(){const location=useLocation(),navigate=useNavigate();return <><output aria-label="Current queue location">{location.pathname+location.search}</output><button onClick={()=>navigate(-1)}>Previous queue view</button></>;}
function show(path='/qa?attempt=attempt'){return render(<MemoryRouter initialEntries={[path]}><QualityAssessmentApproval/><QueueLocation/></MemoryRouter>);}
async function ready(){
 show();
 await screen.findByLabelText('QA rationale and evidence');
 await screen.findByText(/0 of 2 published criteria checked/);
}
function verifyPublishedCriteria(){
 for(const code of ['LO1','LO2']){
  const input=screen.getByLabelText(`I checked ${code} against the rubric and submitted evidence`);
  expect(input).not.toBeChecked();
  fireEvent.click(input);
  expect(input).toBeChecked();
 }
}
it('displays the published rubric with the exact marker revision and numbered source evidence',async()=>{await ready();expect(screen.getByText('Marker revision 2')).toBeInTheDocument();expect(screen.getAllByText('Explain the method')).toHaveLength(2);expect(screen.getByText('LO1 — 40 / 50 points')).toBeInTheDocument();expect(screen.getByLabelText('Numbered submitted text')).toHaveTextContent('Submitted learner evidence');});
it('requires each criterion check before approval and sends the reviewed revision',async()=>{await ready();fireEvent.change(screen.getByLabelText('QA rationale and evidence'),{target:{value:'I checked the evidence and confirmed it meets the published criteria.'}});expect(screen.getByText('Approve mark')).toBeDisabled();verifyPublishedCriteria();await waitFor(()=>expect(screen.getByRole('button',{name:'Approve mark'})).toBeEnabled());fireEvent.click(screen.getByRole('button',{name:'Approve mark'}));await waitFor(()=>expect(state.rpc).toHaveBeenCalledWith('review_uni_mark_revision',expect.objectContaining({p_attempt:'attempt',p_revision:2,p_action:'approve'})));});
it('allows a reasoned return without claiming all criteria were verified',async()=>{await ready();fireEvent.change(screen.getByLabelText('QA rationale and evidence'),{target:{value:'The evidence does not support the points awarded for LO1. Please review.'}});fireEvent.click(screen.getByText('Return to marker for correction'));await waitFor(()=>expect(state.rpc).toHaveBeenCalledWith('review_uni_mark_revision',expect.objectContaining({p_action:'return',p_revision:2})));});
it('keeps release a separate revision-bound action',async()=>{state.status='qa_approved';show();fireEvent.click(await screen.findByText('Release approved result to student'));await waitFor(()=>expect(state.rpc).toHaveBeenCalledWith('review_uni_mark_revision',{p_attempt:'attempt',p_revision:2,p_action:'release',p_rationale:''}));expect(screen.queryByText('Approve mark')).toBeNull();});
it('shows stale-revision errors without silently approving another mark',async()=>{state.rpc.mockResolvedValue({error:{message:'The mark has changed. Reload and review the latest revision.'}});await ready();fireEvent.change(screen.getByLabelText('QA rationale and evidence'),{target:{value:'My recorded review must not apply to a different revision.'}});verifyPublishedCriteria();fireEvent.click(screen.getByText('Approve mark'));await waitFor(()=>expect(state.error).toHaveBeenCalledWith(expect.stringContaining('mark has changed')));expect(screen.getByLabelText('QA rationale and evidence')).toHaveValue('My recorded review must not apply to a different revision.');expect(state.rpc).toHaveBeenCalledTimes(1);});
it('filters completed work and protects unsent rationale when switching',async()=>{await ready();expect(screen.queryByText(/ref done/)).toBeNull();fireEvent.change(screen.getByLabelText('Review stage'),{target:{value:'all'}});fireEvent.change(screen.getByLabelText('QA rationale and evidence'),{target:{value:'Unsent rationale'}});vi.mocked(window.confirm).mockReturnValue(false);fireEvent.click(screen.getByText(/ref done/));expect(screen.getByLabelText('QA rationale and evidence')).toHaveValue('Unsent rationale');});
it.each([
 {stage:'review',status:'human_marked',matching:1},
 {stage:'release',status:'qa_approved',matching:1},
 {stage:'all',status:'human_marked',matching:2},
])('opens the $stage queue directly from a workload link',async({stage,status,matching})=>{
 state.status=status;show(`/qa/assessment-approval?stage=${stage}`);
 expect(await screen.findByRole('combobox',{name:'Review stage'})).toHaveValue(stage);
 expect(screen.getByRole('status',{name:'IQA queue results'})).toHaveTextContent(`${matching} of 2 allocated attempts match this view.`);
 expect(screen.getByRole('button',{name:/ref attempt/})).toBeInTheDocument();
 expect(Boolean(screen.queryByRole('button',{name:/ref done/}))).toBe(stage==='all');
 expect(state.rpc).not.toHaveBeenCalled();
});
it('preserves the selected review and unrelated URL context through stage history and a focused reset',async()=>{
 show('/qa/assessment-approval?attempt=attempt&stage=review&returnTo=quality');
 const rationale=await screen.findByLabelText('QA rationale and evidence');
 fireEvent.change(rationale,{target:{value:'Unsent rationale stays with this assessment while the queue changes.'}});
 fireEvent.change(screen.getByRole('combobox',{name:'Review stage'}),{target:{value:'all'}});
 expect(screen.getByLabelText('Current queue location')).toHaveTextContent('attempt=attempt&stage=all&returnTo=quality');
 expect(screen.getByRole('status',{name:'IQA queue results'})).toHaveTextContent('2 of 2');
 fireEvent.click(screen.getByRole('button',{name:'Previous queue view'}));
 await waitFor(()=>expect(screen.getByRole('combobox',{name:'Review stage'})).toHaveValue('review'));
 const search=screen.getByRole('searchbox',{name:'Find an assessment'});
 fireEvent.change(search,{target:{value:'no matching assessment'}});
 expect(screen.getByRole('status',{name:'IQA queue results'})).toHaveTextContent('0 of 2');
 fireEvent.click(screen.getByRole('button',{name:'Clear queue filters'}));
 expect(search).toHaveValue('');expect(search).toHaveFocus();
 expect(screen.getByRole('combobox',{name:'Review stage'})).toHaveValue('action');
 expect(screen.getByLabelText('Current queue location')).toHaveTextContent('/qa/assessment-approval?attempt=attempt&returnTo=quality');
 expect(screen.getByRole('status',{name:'IQA queue results'})).toHaveTextContent('1 of 2');
 expect(rationale).toHaveValue('Unsent rationale stays with this assessment while the queue changes.');
 expect(window.confirm).not.toHaveBeenCalled();expect(state.rpc).not.toHaveBeenCalled();
});
it('falls back to actionable work for an unknown stage and bounds search input',async()=>{
 show('/qa/assessment-approval?stage=untrusted&attempt=attempt');
 expect(await screen.findByRole('combobox',{name:'Review stage'})).toHaveValue('action');
 expect(screen.queryByRole('button',{name:/ref done/})).not.toBeInTheDocument();
 const search=screen.getByRole('searchbox',{name:'Find an assessment'});
 fireEvent.change(search,{target:{value:'x'.repeat(130)}});
 expect(search).toHaveValue('x'.repeat(120));
 expect(screen.getByRole('status',{name:'IQA queue results'})).toHaveTextContent('0 of 2');
 fireEvent.click(screen.getByRole('button',{name:'Clear queue filters'}));
 expect(screen.getByLabelText('Current queue location')).toHaveTextContent('/qa/assessment-approval?attempt=attempt');
 expect(screen.getByLabelText('QA rationale and evidence')).toBeInTheDocument();
});
it('does not load an unallocated attempt from the URL',async()=>{show('/qa?attempt=other');await screen.findByText(/Your QA queue/);expect(screen.queryByText('Approve mark')).toBeNull();});
it('clears private review state on account change',async()=>{const view=show();await screen.findByLabelText('QA rationale and evidence');state.user={id:'other',tenantId:'other-centre',role:'iqa_officer',roles:['iqa_officer']};view.rerender(<MemoryRouter><QualityAssessmentApproval/></MemoryRouter>);await screen.findByText('No allocated QA work is available.');expect(screen.queryByText('Individual feedback')).toBeNull();});


it('blocks a second approval while a failed or unconfirmed decision is awaiting refresh',async()=>{
 state.rpc.mockRejectedValueOnce(Error('Connection interrupted'));await ready();
 fireEvent.change(screen.getByLabelText('QA rationale and evidence'),{target:{value:'This review must retain the rationale after a connection interruption.'}});
 verifyPublishedCriteria();
 const button=screen.getByRole('button',{name:'Approve mark'});
 fireEvent.click(button);fireEvent.click(button);
 await waitFor(()=>expect(state.error).toHaveBeenCalledWith('Connection interrupted'));
 expect(state.rpc).toHaveBeenCalledTimes(1);
 expect(button).toBeDisabled();
 expect(screen.getByLabelText('QA rationale and evidence')).toHaveValue('This review must retain the rationale after a connection interruption.');
 fireEvent.click(screen.getByRole('button',{name:'Refresh review'}));
 await screen.findByLabelText('QA rationale and evidence');expect(screen.getByLabelText('QA rationale and evidence')).toHaveValue('');
});
it('never treats a void server receipt alone as a verified IQA result',async()=>{
 await ready();fireEvent.change(screen.getByLabelText('QA rationale and evidence'),{target:{value:'Check every published criterion and keep the recorded rationale.'}});
 verifyPublishedCriteria();fireEvent.click(screen.getByRole('button',{name:'Approve mark'}));
 await screen.findByText(/exact decision or release record could not be confirmed/);
 expect(screen.getByRole('button',{name:'Approve mark'})).toBeDisabled();
 expect(screen.getByLabelText('QA rationale and evidence')).toHaveValue('Check every published criterion and keep the recorded rationale.');
});
it('requires the active IQA role even if an institutional account has a secondary IQA membership',async()=>{
 state.user={id:'qa',tenantId:'centre',role:'centre_director',roles:['centre_director','iqa_officer']};show();
 expect(await screen.findByRole('alert')).toHaveTextContent('active IQA role');expect(screen.queryByText('Approve mark')).toBeNull();expect(state.rpc).not.toHaveBeenCalled();
});
it('checks distinct reviewer, marker and lecturer, revision, unique scores and arithmetic',()=>{
 const allocation={attempt_id:'a',qa_reviewer_id:'qa',marker_id:'marker'};
 const mark={attempt_id:'a',marker_id:'marker',revision:2,criteria_scores:[{code:'A',points:40},{code:'B',points:40}],raw_score:80,adjusted_score:77.5,penalty_points:2.5};
 const rubric=[{criterion_code:'A',max_points:50},{criterion_code:'B',max_points:50}];
 expect(iqaWorkspaceAllowed({id:'qa',tenantId:'centre',role:'iqa_officer',roles:['iqa_officer']})).toBe(true);
 expect(independentReviewAllowed('a','qa','lecturer',allocation,mark)).toBe(true);
 expect(independentReviewAllowed('a','qa','qa',allocation,mark)).toBe(false);
 expect(independentReviewAllowed('a','qa','lecturer',allocation,{...mark,marker_id:'qa'})).toBe(false);
 expect(reviewRubricComplete(mark,rubric,['A','B'])).toBe(true);
 expect(reviewRubricComplete(mark,rubric,['A'])).toBe(false);
 expect(reviewRubricComplete({...mark,criteria_scores:[mark.criteria_scores[0],mark.criteria_scores[0]]},rubric,['A','B'])).toBe(false);
 expect(reviewRubricComplete({...mark,adjusted_score:80},rubric,['A','B'])).toBe(false);
});
it('requires exact persisted decision and release records',()=>{
 const expected={id:'a',student:'student',brief:'brief',reviewer:'qa',revision:2,action:'approve' as const,rationale:'Verified evidence'};
 const snapshot={attempts:[{id:'a',student_id:'student',brief_id:'brief',status:'qa_approved'}],quality:[{attempt_id:'a',reviewer_id:'qa',mark_revision:2,decision:'approved',rationale:'Verified evidence'}],results:[]};
 expect(confirmedIqaAction(snapshot,expected)).toBe(true);
 expect(confirmedIqaAction(snapshot,{...expected,rationale:'Different rationale'})).toBe(false);
 const release={...expected,action:'release' as const,rationale:''};
 expect(confirmedIqaAction(snapshot,release)).toBe(false);
 const released={...snapshot,attempts:[{...snapshot.attempts[0],status:'released'}],results:[{attempt_id:'a',student_id:'student',brief_id:'brief',approved_mark_revision:2,released_by:'qa'}]};
 expect(confirmedIqaAction(released,release)).toBe(true);
 expect(confirmedIqaAction({...released,results:[{...released.results[0],approved_mark_revision:1}]},release)).toBe(false);
});
