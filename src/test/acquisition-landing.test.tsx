import {afterEach,describe,expect,it,vi} from 'vitest';
import {cleanup,fireEvent,render,screen} from '@testing-library/react';
import {MemoryRouter,useLocation,useNavigate} from 'react-router-dom';
import AcquisitionLanding from '@/pages/promo/AcquisitionLanding';
import AcquisitionCampaignLinks from '@/components/promo/AcquisitionCampaignLinks';
import {acquisitionContext,acquisitionLandingUrl,acquisitionDeliveryPreference,acquisitionDeliverySearch,acquisitionFeeGuideUrl,campaignEnquiryUrl,campaignPrefill} from '@/lib/januaryCampaign';
import {isIndexablePath} from '@/lib/publicSeo';
vi.mock('@/components/PublicNav',()=>({default:()=>null}));
vi.mock('@/components/PublicFooter',()=>({default:()=>null}));
vi.mock('@/components/Seo',()=>({default:()=>null}));
afterEach(cleanup);
const query=(url:string)=>new URL(url,'https://unipathway.pk').searchParams;
describe('student acquisition',()=>{
 it('allows only fixed public market, delivery and channel options',()=>{
  const p=query(campaignEnquiryUrl('languages','pakistan','online','facebook'));
  expect(acquisitionContext(p)).toEqual({market:'pakistan',delivery:'online',channel:'facebook'});
  expect(campaignPrefill(p)?.message).toContain('Pakistan-wide online');
  expect(campaignPrefill(p)?.message).toContain('Online across Pakistan');
  expect(campaignPrefill(p)?.message).toContain('unverified source');
  expect(acquisitionContext(new URLSearchParams('market=pakistan&mode=centre&channel=google'))).toBeNull();
  const invalid=new URLSearchParams('campaign=jan2027&interest=study&market=jhelum&mode=online&channel=private@example.invalid');
  expect(acquisitionContext(invalid)?.channel).toBeUndefined();
  expect(campaignPrefill(invalid)?.message).not.toContain('private@example.invalid');
  expect(acquisitionLandingUrl('jhelum','tiktok')).toBe('/jhelum?channel=tiktok');
  expect(isIndexablePath('/online')).toBe(true);
  expect(isIndexablePath('/jhelum')).toBe(true);
 });
 it('retains nationwide mode and channel and does not present hybrid diplomas as online-only',()=>{
  render(<MemoryRouter initialEntries={['/online?channel=google']}><AcquisitionLanding market="pakistan"/></MemoryRouter>);
  expect(screen.getByRole('heading',{name:'Learn online, anywhere in Pakistan'})).toBeInTheDocument();
  const href=screen.getByRole('link',{name:/Enquire\s*:\s*IELTS preparation/}).getAttribute('href')!;
  expect(acquisitionContext(query(href))).toEqual({market:'pakistan',delivery:'online',channel:'google'});
  expect(screen.queryByRole('button',{name:'In class'})).toBeNull();
  expect(screen.getByText(/these are not advertised as fully online/)).toBeInTheDocument();
 });
 it('updates the Jhelum preference on every course enquiry',()=>{
  render(<MemoryRouter initialEntries={['/jhelum?channel=flyer']}><AcquisitionLanding market="jhelum"/></MemoryRouter>);
  const link=()=>query(screen.getByRole('link',{name:/Enquire\s*:\s*Classes 9–12 tuition/}).getAttribute('href')!);
  expect(acquisitionContext(link())?.delivery).toBe('centre');
  fireEvent.click(screen.getByRole('button',{name:'Online'}));
  expect(acquisitionContext(link())).toEqual({market:'jhelum',delivery:'online',channel:'flyer'});
 });
 it('builds shareable official links in the marketing dashboard widget',()=>{
  render(<MemoryRouter><AcquisitionCampaignLinks/></MemoryRouter>);
  expect(screen.getByLabelText('Campaign link')).toHaveValue('https://unipathway.pk/online?channel=facebook');
  fireEvent.change(screen.getByLabelText('Audience'),{target:{value:'jhelum'}});
  fireEvent.change(screen.getByLabelText('Advertising channel'),{target:{value:'whatsapp'}});
  expect(screen.getByLabelText('Campaign link')).toHaveValue('https://unipathway.pk/jhelum?channel=whatsapp');
  expect(screen.getByRole('link',{name:'Preview landing page'})).toHaveAttribute('href','/jhelum?channel=whatsapp');
 });
});

describe('programme-targeted acquisition',()=>{
 it('allowlists the course and Jhelum delivery preference',()=>{
  expect(acquisitionLandingUrl('jhelum','facebook','ielts','online')).toBe('/jhelum/ielts?channel=facebook&mode=online');
  expect(acquisitionLandingUrl('pakistan','google','acca','centre')).toBe('/online/acca?channel=google');
  for(const market of ['online','jhelum'])for(const course of ['tuition','ielts','acca','technology'])expect(isIndexablePath('/'+market+'/'+course)).toBe(true);
 });
 it('preserves the chosen course, mode and channel from advertising to enquiry',()=>{
  render(<MemoryRouter initialEntries={['/jhelum/ielts?channel=instagram&mode=online']}><AcquisitionLanding market="jhelum" programme="ielts"/></MemoryRouter>);
  expect(screen.getByRole('heading',{name:'IELTS preparation in Jhelum or online'})).toBeInTheDocument();
  expect(screen.queryByRole('heading',{name:'ACCA preparation'})).toBeNull();
  const enquiry=screen.getByRole('link',{name:'Send a study enquiry'}).getAttribute('href')!;
  expect(query(enquiry).get('area')).toBe('languages');
  expect(acquisitionContext(query(enquiry))).toEqual({market:'jhelum',delivery:'online',channel:'instagram'});
  expect(screen.getByRole('link',{name:'Nationwide online learning'})).toHaveAttribute('href','/online/ielts?channel=instagram');
  expect(decodeURIComponent(screen.getByRole('link',{name:'WhatsApp admissions'}).getAttribute('href')!)).toContain('IELTS preparation');
 });
 it('generates targeted links for the marketing team',()=>{
  render(<MemoryRouter><AcquisitionCampaignLinks/></MemoryRouter>);
  fireEvent.change(screen.getByLabelText('Audience'),{target:{value:'jhelum'}});
  fireEvent.change(screen.getByLabelText('Programme'),{target:{value:'technology'}});
  fireEvent.change(screen.getByLabelText('Delivery preference'),{target:{value:'centre'}});
  expect(screen.getByLabelText('Campaign link')).toHaveValue('https://unipathway.pk/jhelum/technology?channel=facebook&mode=centre');
  fireEvent.change(screen.getByLabelText('Audience'),{target:{value:'pakistan'}});
  expect(screen.getByLabelText('Campaign link')).toHaveValue('https://unipathway.pk/online/technology?channel=facebook');
 });
});

describe('public delivery navigation continuity',()=>{
 it('keeps Jhelum preferences shareable and cannot turn nationwide pages into classroom enquiries',()=>{
  const original=new URLSearchParams('channel=flyer&utm_source=poster');
  const next=acquisitionDeliverySearch('jhelum',original,'online');
  expect(original.has('mode')).toBe(false);
  expect(next.get('channel')).toBe('flyer');
  expect(next.get('utm_source')).toBe('poster');
  expect(acquisitionDeliveryPreference('jhelum',next)).toBe('online');
  expect(acquisitionDeliveryPreference('pakistan',new URLSearchParams('mode=centre'))).toBe('online');
  expect(query(acquisitionFeeGuideUrl('pakistan','centre','acca','google')).get('mode')).toBe('online');
 });
 it('restores delivery after browser navigation and links each course to its own fee guide',()=>{
  function Probe(){
   const location=useLocation(),navigate=useNavigate();
   return <><output aria-label="Current selection">{location.search}</output><button onClick={()=>navigate(-1)}>Back one page</button><AcquisitionLanding market="jhelum"/></>;
  }
  render(<MemoryRouter initialEntries={['/jhelum?channel=flyer']}><Probe/></MemoryRouter>);
  fireEvent.click(screen.getByRole('button',{name:'Online'}));
  expect(screen.getByLabelText('Current selection')).toHaveTextContent('mode=online');
  const href=screen.getByRole('link',{name:/View indicative fees\s*:\s*IELTS preparation/}).getAttribute('href')!;
  expect(query(href).get('programme')).toBe('ielts');
  expect(acquisitionContext(query(href))).toEqual({market:'jhelum',delivery:'online',channel:'flyer'});
  fireEvent.click(screen.getByRole('button',{name:'Back one page'}));
  expect(screen.getByRole('button',{name:'In class'})).toHaveAttribute('aria-pressed','true');
  expect(query(screen.getByRole('link',{name:/View indicative fees\s*:\s*IELTS preparation/}).getAttribute('href')!).get('mode')).toBe('centre');
 });
});
