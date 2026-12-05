import {afterEach,describe,expect,it,vi} from 'vitest';
import {cleanup,fireEvent,render,screen} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import IntroductoryLearning from '@/pages/promo/IntroductoryLearning';
import {introductoryEnquiryUrl,introductoryPrefill,introductoryLandingUrl} from '@/lib/introductoryLearning';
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
