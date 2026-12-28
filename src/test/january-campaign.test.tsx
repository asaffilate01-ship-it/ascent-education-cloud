import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import {act,cleanup,fireEvent,render,screen,within} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import JanuaryCampaign from '@/components/promo/JanuaryCampaign';
import {tutorEnquiryUrl,CAMPAIGN_KEY,campaignPrefill,campaignRecruitmentUrl,campaignEnquiryUrl,campaignWhatsApp} from '@/lib/januaryCampaign';
vi.mock('@/components/CookieConsent',()=>({getConsent:()=>localStorage.getItem('cookie_consent_v2')?{essential:true}:null}));
const show=()=>render(<MemoryRouter><JanuaryCampaign/></MemoryRouter>);
beforeEach(()=>{sessionStorage.clear();localStorage.clear();localStorage.setItem('cookie_consent_v2','{}');});
afterEach(()=>{cleanup();vi.useRealTimers();});
describe('January intake and recruitment',()=>{
 it('shows official logo, both panels, correct contacts and closing control',()=>{show();fireEvent.click(screen.getByRole('button',{name:/January 2027 · Enrolment/}));const dialog=screen.getByRole('dialog');expect(within(dialog).getByRole('img',{name:'UniPathway'})).toBeInTheDocument();expect(within(dialog).getByText('Part-time tutors')).toBeInTheDocument();expect(within(dialog).getByText('Years 9–12 STEM tuition')).toBeInTheDocument();expect(within(dialog).getByRole('link',{name:'Tutor & lecturer application'})).toHaveAttribute('href','/teach-with-us/apply');fireEvent.click(within(dialog).getByRole('button',{name:'Close January 2027 announcement'}));expect(screen.queryByRole('dialog')).toBeNull();expect(screen.getByRole('region',{name:'January 2027 enrolment and recruitment'})).toBeInTheDocument();});
 it('uses the exact start wording, separately illustrated panels and original logo in both surfaces',()=>{show();fireEvent.click(screen.getByRole('button',{name:/January 2027 · Enrolment/}));const dialog=screen.getByRole('dialog',{name:'Starting from January 2027'});expect(within(dialog).getByRole('img',{name:/female tutor and learner/})).toHaveAttribute('src','/images/heroes/academy-english-v1-640.webp');expect(within(dialog).getByRole('img',{name:/male instructor/})).toHaveAttribute('src','/images/heroes/academy-technology-v2-640.webp');fireEvent.click(within(dialog).getByRole('button',{name:'Close January 2027 announcement'}));const banner=screen.getByRole('region',{name:'January 2027 enrolment and recruitment'});expect(within(banner).getByRole('heading',{name:'Starting from January 2027'})).toBeInTheDocument();expect(within(banner).getAllByRole('img')).toHaveLength(3);});
 it('keeps discovery usable and remembers dismissal within this tab',()=>{
  const view=show();expect(screen.queryByRole('dialog')).toBeNull();
  fireEvent.click(screen.getByRole('button',{name:'Dismiss January notice'}));
  expect(sessionStorage.getItem(CAMPAIGN_KEY)).toBe('1');view.unmount();show();
  expect(screen.queryByRole('button',{name:'Dismiss January notice'})).toBeNull();
  expect(screen.getByRole('region',{name:'January 2027 enrolment and recruitment'})).toBeVisible();
 });
 it('waits for the cookie decision and never tracks personal details',()=>{localStorage.clear();show();expect(screen.queryByRole('dialog')).toBeNull();localStorage.setItem('cookie_consent_v2','{}');act(()=>window.dispatchEvent(new Event('unipathway:cookie-consent-changed')));expect(screen.getByRole('button',{name:'Dismiss January notice'})).toBeVisible();expect(screen.queryByRole('dialog')).toBeNull();});
 it('prefills only allowlisted campaign choices and a valid international WhatsApp number',()=>{const p=new URL(campaignEnquiryUrl('languages'),'https://example.test').searchParams;expect(campaignPrefill(p)?.message).toContain('IELTS preparation');expect(campaignPrefill(new URL(campaignRecruitmentUrl,'https://example.test').searchParams)?.kind).toBe('recruitment');expect(campaignPrefill(new URLSearchParams('campaign=other&interest=study'))).toBeNull();expect(campaignWhatsApp()).toContain('https://wa.me/923090737000?');});
});

it('keeps qualification planning separate from January preparation enquiries',()=>{const p=new URL(campaignEnquiryUrl('qualifications'),'https://example.test').searchParams;expect(campaignPrefill(p)?.title).toBe('Future qualification pathway interest');expect(campaignPrefill(p)?.message).toContain('not confirmation of a January start');expect(campaignPrefill(p)?.message).toContain('published course offer');});

it('only carries known recruitment channels to the editable enquiry',()=>{
 const via=new URL(tutorEnquiryUrl(new URLSearchParams('channel=google&email=private')),'https://unipathway.pk');
 expect(via.search).not.toContain('private');
 expect(campaignPrefill(via.searchParams)?.message).toContain('google (unverified source)');
 expect(tutorEnquiryUrl(new URLSearchParams('channel=unknown'))).toBe(campaignRecruitmentUrl);
});
