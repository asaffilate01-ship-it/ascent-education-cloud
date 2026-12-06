import {afterEach,describe,expect,it,vi} from 'vitest';
import {cleanup,fireEvent,render,screen} from '@testing-library/react';
import {MemoryRouter,Routes,Route,useLocation,useNavigate} from 'react-router-dom';
import IntroductoryLearning from '@/pages/promo/IntroductoryLearning';
import {introductoryEnquiryUrl,introductoryPrefill,introductoryLandingUrl,introductoryDraft} from '@/lib/introductoryLearning';
vi.mock('@/components/PublicNav',()=>({default:()=>null}));
vi.mock('@/components/PublicFooter',()=>({default:()=>null}));
vi.mock('@/components/Seo',()=>({default:()=>null}));
afterEach(cleanup);
const query=(url:string)=>new URL(url,'https://unipathway.pk').searchParams;
describe('introductory learning requests',()=>{
 it('carries only approved public preferences and never confirms a booking',()=>{
  const p=query(introductoryEnquiryUrl('trial','ielts','pakistan','online','evening','facebook'));
  expect(p.get('area')).toBe('languages');
  expect(p.get('channel')).toBe('facebook');
  expect(introductoryPrefill(p)?.note).toContain('Evening (Pakistan time)');
  expect(introductoryPrefill(p)?.note).toContain('No appointment or place has been booked');
  p.set('window','private@example.invalid');
  expect(introductoryPrefill(p)).toBeNull();
 });
 it('requires a centre visit to use Jhelum in-person delivery',()=>{
  const p=query(introductoryEnquiryUrl('visit','technology','pakistan','online','morning'));
  expect(p.get('market')).toBe('jhelum');expect(p.get('mode')).toBe('centre');
  expect(introductoryPrefill(p)?.title).toBe('Jhelum centre visit request');
  p.set('mode','online');expect(introductoryPrefill(p)).toBeNull();
 });
 it('lets students choose course and window before review',()=>{
  render(<MemoryRouter initialEntries={['/free-trial?programme=acca&channel=google']}><IntroductoryLearning kind="trial"/></MemoryRouter>);
  expect(screen.getByLabelText('Programme')).toHaveValue('acca');
  fireEvent.change(screen.getByLabelText('Preferred time window'),{target:{value:'afternoon'}});
  const p=query(screen.getByRole('link',{name:/Review enquiry/}).getAttribute('href')!);
  expect(p.get('area')).toBe('accounting');expect(p.get('window')).toBe('afternoon');expect(p.get('channel')).toBe('google');
 });
});

it('preserves public programme and channel on cross-navigation in older webviews',()=>{expect(introductoryLandingUrl('trial','ielts','jhelum','online','google')).toBe('/free-trial?programme=ielts&market=jhelum&mode=online&channel=google');});

it('validates preferred dates against the Pakistan calendar and rejects forged URL dates',()=>{
 const now=new Date('2026-12-04T20:00:00Z');
 const p=query(introductoryEnquiryUrl('trial','ielts','pakistan','online','evening'));
 p.set('introductoryDate','2027-01-01');
 expect(introductoryPrefill(p,undefined,now)?.preferredDate).toBe('');
 expect(introductoryPrefill(p,{introductoryDate:'2026-12-04'},now)?.preferredDate).toBe('');
 expect(introductoryPrefill(p,{introductoryDate:'2026-12-05'},now)?.note).toContain('Preferred introductory date (Pakistan time): 2026-12-05.');
 expect(introductoryPrefill(p,{introductoryDate:'2027-02-30'},now)?.preferredDate).toBe('');
 expect(introductoryPrefill(p,{introductoryDate:'2027-05-01'},now)?.preferredDate).toBe('');
});

it('keeps only validated date and window preferences in browser history',()=>{
 expect(introductoryDraft({introductoryWindow:'private@example.invalid',introductoryDate:'2027-02-30',contact:'private@example.invalid'})).toEqual({introductoryWindow:'flexible',introductoryDate:''});
 expect(introductoryDraft({introductoryWindow:'evening',introductoryDate:'2027-01-12',contact:'private@example.invalid'})).toEqual({introductoryWindow:'evening',introductoryDate:'2027-01-12'});
});
it('restores introductory choices on return from review without putting the date in the URL',()=>{
 const Review=()=>{const location=useLocation(),navigate=useNavigate();return <><output aria-label="Review URL">{location.search}</output><output aria-label="Review date">{location.state?.introductoryDate}</output><button onClick={()=>navigate(-1)}>Back to preferences</button></>};
 const Current=()=>{const location=useLocation();return <><output aria-label="Current URL">{location.search}</output><IntroductoryLearning kind="trial"/></>};
 render(<MemoryRouter initialEntries={['/free-trial?programme=ielts&channel=google']}><Routes><Route path="/free-trial" element={<Current/>}/><Route path="/tenant/unipathway/contact" element={<Review/>}/></Routes></MemoryRouter>);
 const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Karachi',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());
 const day=['year','month','day'].map(part=>today.find(p=>p.type===part)?.value).join('-');
 fireEvent.change(screen.getByLabelText('Programme'),{target:{value:'acca'}});
 fireEvent.click(screen.getByRole('button',{name:'In Jhelum'}));
 fireEvent.change(screen.getByLabelText('Preferred time window'),{target:{value:'evening'}});
 fireEvent.change(screen.getByLabelText('Preferred date (optional)'),{target:{value:day}});
 expect(screen.getByLabelText('Current URL')).not.toHaveTextContent(day);
 fireEvent.click(screen.getByRole('link',{name:/Review enquiry/}));
 expect(screen.getByLabelText('Review date')).toHaveTextContent(day);
 expect(screen.getByLabelText('Review URL')).not.toHaveTextContent(day);
 expect(screen.getByLabelText('Review URL')).toHaveTextContent('window=evening');
 fireEvent.click(screen.getByRole('button',{name:'Back to preferences'}));
 expect(screen.getByLabelText('Programme')).toHaveValue('acca');
 expect(screen.getByRole('button',{name:'In Jhelum'})).toHaveAttribute('aria-pressed','true');
 expect(screen.getByLabelText('Preferred time window')).toHaveValue('evening');
 expect(screen.getByLabelText('Preferred date (optional)')).toHaveValue(day);
 fireEvent.click(screen.getByRole('button',{name:'Clear preferred date'}));
 expect(screen.getByLabelText('Preferred date (optional)')).toHaveValue('');
});
