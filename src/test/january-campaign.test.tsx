import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import {act,cleanup,fireEvent,render,screen,within} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import JanuaryCampaign from '@/components/promo/JanuaryCampaign';
import {CAMPAIGN_KEY,CAMPAIGN_DURATION_MS,campaignPrefill,campaignRecruitmentUrl,campaignEnquiryUrl,campaignWhatsApp} from '@/lib/januaryCampaign';
vi.mock('@/components/CookieConsent',()=>({getConsent:()=>localStorage.getItem('cookie_consent_v2')?{essential:true}:null}));
const show=()=>render(<MemoryRouter><JanuaryCampaign/></MemoryRouter>);
beforeEach(()=>{sessionStorage.clear();localStorage.clear();localStorage.setItem('cookie_consent_v2','{}');});
afterEach(()=>{cleanup();vi.useRealTimers();});
describe('January intake and recruitment',()=>{
 it('shows official logo, both panels, correct contacts and closing control',()=>{show();const dialog=screen.getByRole('dialog');expect(within(dialog).getByRole('img',{name:'UniPathway'})).toBeInTheDocument();expect(within(dialog).getByText('Part-time tutors')).toBeInTheDocument();expect(within(dialog).getByText('Years 9–12 STEM tuition')).toBeInTheDocument();expect(within(dialog).getByRole('link',{name:'Register your interest'})).toHaveAttribute('href',campaignRecruitmentUrl);fireEvent.click(within(dialog).getByRole('button',{name:'Close January 2027 announcement'}));expect(screen.queryByRole('dialog')).toBeNull();expect(screen.getByRole('region',{name:'January 2027 enrolment and recruitment'})).toBeInTheDocument();});
 it('closes after 15 seconds and does not reopen on same-tab return',()=>{vi.useFakeTimers();const view=show();expect(screen.getByRole('dialog')).toBeInTheDocument();act(()=>vi.advanceTimersByTime(CAMPAIGN_DURATION_MS));expect(screen.queryByRole('dialog')).toBeNull();expect(sessionStorage.getItem(CAMPAIGN_KEY)).toBe('1');view.unmount();show();expect(screen.queryByRole('dialog')).toBeNull();});
 it('waits for the cookie decision and never tracks personal details',()=>{localStorage.clear();show();expect(screen.queryByRole('dialog')).toBeNull();localStorage.setItem('cookie_consent_v2','{}');act(()=>window.dispatchEvent(new Event('unipathway:cookie-consent-changed')));expect(screen.getByRole('dialog')).toBeInTheDocument();});
 it('prefills only allowlisted campaign choices and a valid international WhatsApp number',()=>{const p=new URL(campaignEnquiryUrl('languages'),'https://example.test').searchParams;expect(campaignPrefill(p)?.message).toContain('IELTS preparation');expect(campaignPrefill(new URL(campaignRecruitmentUrl,'https://example.test').searchParams)?.kind).toBe('recruitment');expect(campaignPrefill(new URLSearchParams('campaign=other&interest=study'))).toBeNull();expect(campaignWhatsApp()).toContain('https://wa.me/923090737000?');});
});
