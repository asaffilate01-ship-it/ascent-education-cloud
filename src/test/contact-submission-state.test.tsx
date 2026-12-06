import {consultationDateBounds} from '@/lib/consultationRequest';
import {act,cleanup,fireEvent,render,screen,waitFor} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import TenantContactPage from '@/pages/tenant/TenantContactPage';
const state=vi.hoisted(()=>({invoke:vi.fn(),toast:{success:vi.fn(),error:vi.fn()}}));
vi.mock('@/integrations/supabase/client',()=>({supabase:{functions:{invoke:state.invoke}}}));
vi.mock('sonner',()=>({toast:state.toast}));
vi.mock('@/components/TenantNav',()=>({default:()=>null}));
vi.mock('@/components/enquiry/TurnstileChallenge',()=>({default:({onToken}:{onToken:(value:string)=>void})=><button type="button" onClick={()=>onToken('synthetic-turnstile-token-not-live')}>Complete synthetic challenge</button>}));vi.mock('@/components/PublicFooter',()=>({default:()=>null}));vi.mock('@/components/SocialIcons',()=>({default:()=>null}));vi.mock('@/components/Seo',()=>({default:()=>null}));vi.mock('@/components/PublicHero',()=>({default:({children}:{children:React.ReactNode})=><div>{children}</div>}));
vi.mock('@/hooks/useTenantBranding',()=>({useTenantBranding:()=>({brandName:'UniPathway',primaryColor:'navy'})}));
afterEach(()=>{cleanup();vi.unstubAllEnvs();});beforeEach(()=>{vi.clearAllMocks();});
function mount(){return render(<MemoryRouter initialEntries={['/contact?course=Sewing']}><TenantContactPage/></MemoryRouter>);}
function fill(){fireEvent.change(screen.getByLabelText('Full Name *'),{target:{value:'Synthetic Learner'}});fireEvent.change(screen.getByLabelText('Email *'),{target:{value:'learner@example.invalid'}});}
function submit(){fireEvent.submit(document.getElementById('contact-form')!);}
it('blocks duplicate submits and disables editing until an explicit success receipt arrives',async()=>{
 let resolve:(value:unknown)=>void=()=>{};state.invoke.mockImplementation(()=>new Promise(r=>{resolve=r;}));mount();fill();submit();submit();
 expect(state.invoke).toHaveBeenCalledTimes(1);expect(screen.getByLabelText('Full Name *')).toBeDisabled();expect(screen.getByLabelText('Message *')).toBeDisabled();
 await act(async()=>{resolve({data:{success:true},error:null});});
 expect(screen.getByRole('status')).toHaveTextContent('Message sent.');expect(screen.getByLabelText('Full Name *')).toHaveValue('');expect(screen.getByLabelText('Full Name *')).toBeEnabled();
});
it('retains the selected course and personal details after a failed receipt, allowing retry',async()=>{
 state.invoke.mockResolvedValueOnce({data:{success:'true'},error:null}).mockResolvedValueOnce({data:{success:true},error:null});mount();fill();submit();
 await screen.findByRole('alert');expect(screen.getByLabelText('Full Name *')).toHaveValue('Synthetic Learner');expect((screen.getByLabelText('Message *') as HTMLTextAreaElement).value).toContain('Sewing');expect(state.toast.success).not.toHaveBeenCalled();
 submit();await waitFor(()=>expect(screen.getByRole('status')).toHaveTextContent('Message sent.'));expect(state.invoke).toHaveBeenCalledTimes(2);
});
it('does not announce late success after the visitor leaves',async()=>{
 let resolve:(value:unknown)=>void=()=>{};state.invoke.mockImplementation(()=>new Promise(r=>{resolve=r;}));const view=mount();fill();submit();view.unmount();
 await act(async()=>{resolve({data:{success:true},error:null});});expect(state.toast.success).not.toHaveBeenCalled();
});

it('uses secure contact only behind the explicit flag with privacy acknowledgement and human challenge',async()=>{
 vi.stubEnv('VITE_UNIPATHWAY_SECURE_CONTACT_ENABLED','true');
 vi.stubEnv('VITE_TURNSTILE_SITE_KEY','synthetic-public-site-key');
 state.invoke.mockResolvedValue({data:{ok:true},error:null});
 mount();fill();
 const send=screen.getByRole('button',{name:'Send Message'});
 expect(send).toBeDisabled();
 const accept=screen.getByRole('checkbox');
 fireEvent.click(accept);
 expect(send).toBeDisabled();
 fireEvent.click(screen.getByRole('button',{name:'Complete synthetic challenge'}));
 expect(send).toBeEnabled();
 fireEvent.click(send);
 await waitFor(()=>expect(state.invoke).toHaveBeenCalledWith('unipathway-secure-contact',{
  body:expect.objectContaining({
   tenant_slug:'unipathway',privacy_acknowledged:true,
   captcha_token:'synthetic-turnstile-token-not-live',email:'learner@example.invalid',
  })
 }));
 expect(await screen.findByRole('status')).toHaveTextContent('Message sent');
 expect(accept).not.toBeChecked();
 expect(send).toBeDisabled();
});
it('does not claim secure contact succeeded from a malformed persistence receipt',async()=>{
 vi.stubEnv('VITE_UNIPATHWAY_SECURE_CONTACT_ENABLED','true');
 vi.stubEnv('VITE_TURNSTILE_SITE_KEY','synthetic-public-site-key');
 state.invoke.mockResolvedValue({data:{ok:'true'},error:null});
 mount();fill();
 fireEvent.click(screen.getByRole('checkbox'));
 fireEvent.click(screen.getByRole('button',{name:'Complete synthetic challenge'}));
 fireEvent.click(screen.getByRole('button',{name:'Send Message'}));
 expect(await screen.findByRole('alert')).toHaveTextContent('could not be confirmed');
 expect(screen.getByLabelText('Full Name *')).toHaveValue('Synthetic Learner');
 expect(screen.queryByText('Message sent. Our admissions team will reply using your contact details.')).toBeNull();
});

it('shows a dedicated enquiry review and an allowlisted edit link without sending anything',()=>{
 const params=new URLSearchParams({area:'qualifications',course:'OTHM Level 4 Diploma in Business Management',level:'level-4',mode:'online',email:'private@example.invalid'});
 render(<MemoryRouter initialEntries={['/contact?'+params]}><TenantContactPage/></MemoryRouter>);
 expect(screen.getByRole('heading',{name:'Review your course enquiry'})).toBeInTheDocument();
 const edit=screen.getByRole('link',{name:'Change study choices'}).getAttribute('href')!;
 const restored=new URL(edit,'https://example.invalid');
 expect(restored.searchParams.get('course')).toBe('OTHM Level 4 Diploma in Business Management');
 expect(restored.searchParams.get('level')).toBe('level-4');
 expect(restored.searchParams.get('mode')).toBe('online');
 expect(restored.searchParams.has('email')).toBe(false);
 expect(state.invoke).not.toHaveBeenCalled();
});

it('routes recruitment exclusively through secure contact and requires the dedicated receipt',async()=>{
 vi.stubEnv('VITE_UNIPATHWAY_SECURE_CONTACT_ENABLED','false');vi.stubEnv('VITE_TURNSTILE_SITE_KEY','synthetic-public-site-key');
 state.invoke.mockResolvedValueOnce({data:{ok:true},error:null}).mockResolvedValueOnce({data:{ok:true,kind:'recruitment',profile_version:1},error:null});
 render(<MemoryRouter initialEntries={['/contact?campaign=jan2027&interest=recruitment']}><TenantContactPage/></MemoryRouter>);fill();
 expect(screen.getByLabelText('Subject')).toHaveValue('Recruitment Enquiry');
 const profile={"role":"tutor","subject":"technology","location":"Jhelum","mode":"both","qualifications":"BSc Computing","experience_years":3,"availability":"Monday to Friday, evenings","maximum_level":"level5"};
 for(const [key,value] of Object.entries(profile))fireEvent.change(document.getElementById('candidate-'+key)!,{target:{value:String(value)}});
 submit();expect(state.invoke).not.toHaveBeenCalled();
 fireEvent.click(screen.getByRole('checkbox'));fireEvent.click(screen.getByRole('button',{name:'Complete synthetic challenge'}));submit();
 expect(await screen.findByRole('alert')).toHaveTextContent('could not be confirmed');
 expect(state.invoke).toHaveBeenCalledWith('unipathway-secure-contact',{body:expect.objectContaining({subject:'Recruitment Enquiry',privacy_acknowledged:true,candidate_profile:profile})});
 fireEvent.click(screen.getByRole('button',{name:'Complete synthetic challenge'}));submit();
 await waitFor(()=>expect(screen.getByRole('status')).toHaveTextContent('review your recruitment enquiry'));
});

it('carries the selected public Jhelum campaign into the existing secure enquiry without personal URL data',async()=>{
 vi.stubEnv('VITE_UNIPATHWAY_SECURE_CONTACT_ENABLED','true');
 vi.stubEnv('VITE_TURNSTILE_SITE_KEY','synthetic-public-site-key');
 state.invoke.mockResolvedValue({data:{ok:true},error:null});
 render(<MemoryRouter initialEntries={['/contact?campaign=jan2027&interest=study&area=tuition&market=jhelum&mode=centre&channel=flyer']}><TenantContactPage/></MemoryRouter>);
 expect(screen.getByText(/Jhelum campaign · In-class preference/)).toBeInTheDocument();
 expect((screen.getByLabelText('Message *') as HTMLTextAreaElement).value).toContain('In class in Jhelum');
 fill();fireEvent.click(screen.getByRole('checkbox'));
 fireEvent.click(screen.getByRole('button',{name:'Complete synthetic challenge'}));submit();
 await waitFor(()=>expect(state.invoke).toHaveBeenCalledWith('unipathway-secure-contact',{body:expect.objectContaining({subject:'Course Enquiry',message:expect.stringContaining('Campaign interest: Jhelum (advertised via flyer; unverified source)')})}));
 expect(await screen.findByRole('status')).toHaveTextContent('Message sent');
});

it('includes the preferred introductory date in reviewed and submitted enquiry without a URL date',async()=>{
 vi.stubEnv('VITE_UNIPATHWAY_SECURE_CONTACT_ENABLED','true');vi.stubEnv('VITE_TURNSTILE_SITE_KEY','synthetic-public-site-key');
 state.invoke.mockResolvedValue({data:{ok:true},error:null});
 const date=consultationDateBounds().max;
 render(<MemoryRouter initialEntries={[{pathname:'/tenant/unipathway/contact',search:'?campaign=jan2027&interest=study&area=languages&market=jhelum&mode=centre&intro=visit&window=morning',state:{introductoryDate:date}}]}><TenantContactPage/></MemoryRouter>);
 const message='Preferred introductory date (Pakistan time): '+date+'.';
 expect((screen.getByLabelText('Message *') as HTMLTextAreaElement).value).toContain(message);
 const edit=screen.getByRole('link',{name:'Change request preferences'});
 expect(edit.getAttribute('href')).toContain('/jhelum/open-day');expect(edit.getAttribute('href')).not.toContain(date);
 fill();fireEvent.click(screen.getByRole('checkbox'));fireEvent.click(screen.getByRole('button',{name:'Complete synthetic challenge'}));submit();
 await waitFor(()=>expect(state.invoke).toHaveBeenCalledWith('unipathway-secure-contact',{body:expect.objectContaining({message:expect.stringContaining(message)})}));
 expect(await screen.findByRole('status')).toHaveTextContent('Message sent');
});
