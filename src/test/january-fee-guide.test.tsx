import {afterEach,describe,expect,it,vi} from 'vitest';
import {cleanup,fireEvent,render,screen} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import JanuaryFeeGuide from '@/pages/promo/JanuaryFeeGuide';
import {feeOptions,feeQuote,feeEnquiryNote,feeProgramme} from '@/lib/januaryFees';
vi.mock('@/components/PublicNav',()=>({default:()=>null}));
vi.mock('@/components/PublicFooter',()=>({default:()=>null}));
vi.mock('@/components/Seo',()=>({default:()=>null}));
afterEach(cleanup);
describe('January 2027 fee guide',()=>{
 it('uses exact class and course prices with the correct billing unit',()=>{
  expect(feeQuote('tuition','pk9','online')?.amount).toBe(3000);
  expect(feeQuote('tuition','intl12','centre')?.amount).toBe(14000);
  expect(feeQuote('ielts','ielts8','centre')?.option.unit).toBe('8-week course');
  expect(feeQuote('acca','skills','online')?.amount).toBe(22000);
  expect(feeQuote('technology','agentic','centre')?.amount).toBe(22000);
  for(const options of Object.values(feeOptions))for(const o of options){expect(o.online).toBeGreaterThan(0);expect(o.centre).toBeGreaterThanOrEqual(o.online);}
 });
 it('rejects mismatched course, invalid programme and unknown option',()=>{
  expect(feeProgramme('unknown')).toBeUndefined();
  expect(feeQuote('ielts','pk9','online')).toBeNull();
  expect(feeEnquiryNote(new URLSearchParams('campaign=jan2027&interest=study&area=tuition&fee_programme=ielts&fee_option=ielts8&mode=online'))).toBe('');
  const params=new URLSearchParams('campaign=jan2027&interest=study&area=languages&fee_programme=ielts&fee_option=ielts8&mode=online&price=1');
  expect(feeEnquiryNote(params)).toContain('PKR 14,000');
 });
 it('updates the selected fee and preserves only catalogue IDs in the enquiry',()=>{
  render(<MemoryRouter initialEntries={['/fees?market=jhelum&channel=flyer']}><JanuaryFeeGuide/></MemoryRouter>);
  fireEvent.change(screen.getByLabelText('Programme'),{target:{value:'ielts'}});
  fireEvent.click(screen.getByRole('button',{name:'In class'}));
  expect(screen.getAllByText('PKR 18,000').length).toBeGreaterThan(0);
  const url=new URL(screen.getByRole('link',{name:/Enquire about this fee/}).getAttribute('href')!,'https://unipathway.pk');
  expect(url.searchParams.get('fee_option')).toBe('ielts8');
  expect(url.searchParams.get('mode')).toBe('centre');
  expect(url.searchParams.get('channel')).toBe('flyer');
  expect(url.searchParams.has('price')).toBe(false);
 });
});

it('preserves an individual ACCA paper and rejects a mismatched paper in the fee note',()=>{
 render(<MemoryRouter initialEntries={['/fees?programme=acca&option=skills&market=jhelum&mode=online']}><JanuaryFeeGuide/></MemoryRouter>);
 fireEvent.change(screen.getByLabelText(/ACCA paper/),{target:{value:'FR'}});
 const link=()=>new URL(screen.getByRole('link',{name:/Enquire about this fee/}).getAttribute('href')!,'https://unipathway.pk').searchParams;
 expect(link().get('fee_paper')).toBe('FR');
 expect(feeEnquiryNote(link())).toContain('FR — Financial Reporting');
 expect(feeEnquiryNote(link())).toContain('PKR 22,000');
 const wrong=link();wrong.set('fee_paper','SBL');
 expect(feeEnquiryNote(wrong)).not.toContain('Strategic Business Leader');
 fireEvent.change(screen.getByLabelText('Course or class'),{target:{value:'knowledge'}});
 expect(link().has('fee_paper')).toBe(false);
});
