import {afterEach,describe,expect,it,vi} from 'vitest';
import {cleanup,fireEvent,render,screen} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import JanuaryFeeGuide from '@/pages/promo/JanuaryFeeGuide';
import {feeOptions,feeQuote,feeEnquiryNote,feeProgramme,academyFeeLinks,readFeeGuideSelection} from '@/lib/januaryFees';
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

it('maps only explicit related academy fees and retains indicative prices and scope caveats',()=>{
 const expected=[['tech','python',['python']],['tech','web',['web','fullstack']],['tech','cert-aws',['aws']],['tech','ai',['ai']],['tech','generative-ai',['genai']],['tech','cloud',['cloud','aws']],['finance','acca-prep',['knowledge']]] as const;
 for(const [kind,track,ids] of expected){
  const links=academyFeeLinks(kind,track);
  expect(links.map(link=>new URL(link.to,'https://unipathway.pk').searchParams.get('option'))).toEqual(ids);
  for(const link of links){
   const url=new URL(link.to,'https://unipathway.pk'),selection=readFeeGuideSelection(url.searchParams);
   expect(url.pathname).toBe('/fees');expect(url.searchParams.has('price')).toBe(false);
   expect(feeQuote(selection.programme,selection.optionId,selection.mode)).not.toBeNull();
  }
 }
 expect(academyFeeLinks('tech','cert-cisco')).toEqual([]);
 expect(academyFeeLinks('tech','constructor')).toEqual([]);
 expect(academyFeeLinks('finance','python')).toEqual([]);
 expect(feeQuote('technology','python','online')?.amount).toBe(8000);
 expect(feeQuote('technology','web','centre')?.amount).toBe(12000);
 expect(feeQuote('technology','python','online')?.option.availability).toContain('confirm the specific course scope');
 expect(feeQuote('technology','web','online')?.option.availability).toContain('confirm the specific web course scope');
 expect(feeQuote('technology','fullstack','online')?.option.availability).toContain('Later launch');
});
it('shows the proposed Python course fee and keeps confirmation separate from enrolment',()=>{
 render(<MemoryRouter initialEntries={['/fees?programme=technology&option=python&mode=online']}><JanuaryFeeGuide/></MemoryRouter>);
 expect(screen.getAllByText('PKR 8,000').length).toBeGreaterThan(0);
 expect(screen.getByText(/January planning priority; confirm the specific course scope/)).toBeInTheDocument();
 expect(screen.getByText(/Django or extended projects may require separate arrangements/)).toBeInTheDocument();
 const href=screen.getByRole('link',{name:/Enquire about this fee/}).getAttribute('href')!;
 const url=new URL(href,'https://unipathway.pk');
 expect(url.searchParams.get('fee_option')).toBe('python');
 expect(url.searchParams.has('price')).toBe(false);
});

it.each([['aws','centre'],['python','online']] as const)('preserves the selected %s fee option in the introductory lesson link',(option,mode)=>{
 render(<MemoryRouter initialEntries={['/fees?programme=technology&option='+option+'&mode='+mode+'&market=jhelum&channel=google']}><JanuaryFeeGuide/></MemoryRouter>);
 const url=new URL(screen.getByRole('link',{name:'Request an introductory lesson'}).getAttribute('href')!,'https://unipathway.pk');
 expect(url.pathname).toBe('/free-trial');
 expect(url.searchParams.get('intro_course')).toBe(option);
 expect(url.searchParams.get('mode')).toBe(mode);
 expect(url.searchParams.get('channel')).toBe('google');
});
