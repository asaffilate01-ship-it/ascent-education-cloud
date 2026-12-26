import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';
import SchoolPage, { SchoolDirectory } from '@/SchoolHub';
import { courseInterestFromParams, courseInterestEnquiryUrl, courseEnquiryPrefill } from '@/lib/courseInterest';

vi.mock('@/components/PublicNav', () => ({default: () => null}));
vi.mock('@/components/PublicFooter', () => ({default: () => null}));
afterEach(cleanup);

it('keeps study abroad guidance outside the twelve schools', () => {
  render(<MemoryRouter><SchoolDirectory /></MemoryRouter>);
  expect(screen.getAllByRole('link', {name:/School of/})).toHaveLength(12);
  expect(screen.getByText('School of Beauty & Wellness')).toBeVisible();
  expect(screen.getByText('Study abroad guidance')).toHaveAttribute('href','/international-study');
  expect(screen.queryByText(/School of International/)).toBeNull();
});

for (const slug of ['finance','aviation','travel','hospitality','beauty','health','business','technology','languages','tuition','construction','creative','markets']) {
  it('preserves admissions and subject context for '+slug, () => {
    render(<MemoryRouter><SchoolPage slug={slug}/></MemoryRouter>);
    const main = within(screen.getByRole('main'));
    const title = main.getByRole('heading',{level:1}).textContent!;
    const params = new URL((main.getByText(/Register interest|Enquire about enrolment/) as HTMLAnchorElement).href).searchParams;
    const interest = courseInterestFromParams(params);
    expect(interest.area).toBe(slug==='finance'?'accounting':slug);
    const follow = new URL(courseInterestEnquiryUrl(interest),'https://example.org');
    expect(courseEnquiryPrefill(follow.searchParams).summary).toBeTruthy();
    for(const a of within(main.getByRole('list')).getAllByRole('link')) {
      const url = new URL((a as HTMLAnchorElement).href);
      expect(url.pathname).toBe('/contact');
      expect(courseEnquiryPrefill(url.searchParams).message).toContain(title+' – '+a.textContent);
    }
    const paths = main.getAllByRole('link').map(a=>a.getAttribute('href'));
    expect(paths).toEqual(expect.arrayContaining(['/login','/student/courses','/lecturer/teaching','/jobs?school='+slug,'/teach-with-us?school='+slug]));
    expect(main.queryByText(/demo|practice|workshop|exercise/i,{selector:'h2, a, button'})).toBeNull();
  });
}

it('finds tuition, filtered qualifications and named enquiries without sending searches to admissions', () => {
  render(<MemoryRouter><SchoolDirectory /></MemoryRouter>);
  const search = screen.getByRole('searchbox');
  for (const year of [9,10,11,12]) {
    expect(screen.getByText('Class '+year)).toHaveAttribute('href','/tuition/class-'+year);
  }
  for (const body of ['Pearson BTEC','ATHE','Qualifi','OTHM']) {
    expect(screen.getByText(body)).toHaveAttribute('href','/qualifications?body='+encodeURIComponent(body));
  }
  for (const term of ['Highfield','NCFE','AAT']) {
    fireEvent.change(search,{target:{value:term}});
    const url = new URL((screen.getByText('Ask about '+term) as HTMLAnchorElement).href);
    expect(courseEnquiryPrefill(url.searchParams).message).toContain(term);
  }
  for (const [term,school] of [['PCAA','Aviation'],['IATA','Aviation'],['Quantminster','Accounting & Finance'],['surveying construction','Construction & Quantity Surveying'],['Class 11','STEM & Academic Tuition'],['hotel operations','Hospitality']]) {
    fireEvent.change(search,{target:{value:term}});
    expect(screen.getByText('School of '+school)).toBeVisible();
  }
});

it('moves keyboard focus to the requested study section', () => {
  render(<MemoryRouter><SchoolDirectory /></MemoryRouter>);
  const target = screen.getByText('Degree pathways & study abroad').closest('section')!;
  target.scrollIntoView = vi.fn();
  fireEvent.click(screen.getByRole('button', { name: 'Degrees & study abroad' }));
  expect(target).toHaveFocus();
  expect(target.scrollIntoView).toHaveBeenCalledOnce();
});

import {programmeSubject} from '@/lib/courseInterest';
import {schoolRoutes,selectedSchool,schoolLink} from '@/lib/schoolRoutes';
import {teachingApplication} from '@/lib/teachingApplication';
import {academyCatalogue} from '@/academyCatalogue';
import {parsePublicMessage} from '../../supabase/functions/_shared/unipathway-public-message';

it('preserves each school through recruitment and career routes without trusting URL text',()=>{
  for(const school of schoolRoutes){
    const params=new URLSearchParams({school:school.slug});
    expect(teachingApplication(params)).toBe('/teach-with-us/apply?school='+school.slug);
    expect(schoolLink('/student/opportunities',params)).toBe('/student/opportunities?school='+school.slug);
    expect(selectedSchool(params)?.job).toBeTruthy();
  }
  expect(teachingApplication(new URLSearchParams('school=untrusted'))).toBe('/teach-with-us/apply');
});

it('retains all 29 local teaching pack codes and the travel subset',()=>{
  expect(new Set(academyCatalogue.map(c=>c.code)).size).toBe(29);
  for(const slug of ['travel','aviation']){
    const view=render(<MemoryRouter initialEntries={['/schools/'+slug+'/courses?course=AV-003']}><SchoolPage slug={slug} catalogue/></MemoryRouter>);
    const url=new URL((screen.getByText('Enquire about this course') as HTMLAnchorElement).href);
    expect(url.searchParams.get('area')).toBe(slug);
    expect(programmeSubject(courseEnquiryPrefill(url.searchParams).summary,'Course Enquiry')).toContain('Course interest - AV-003');
    view.unmount();
  }
});

it('passes the requested programme to the real message parser across all schools',()=>{
  for(const school of schoolRoutes){
    const subject=programmeSubject(school.title,'Course Enquiry');
    const parsed=parsePublicMessage({tenant_slug:'unipathway',privacy_acknowledged:true,request_id:'12345678-1234-4567-8901-123456780001',channel:'admissions',name:'Synthetic Learner',email:'student@example.invalid',phone:'',subject,message:'Please confirm the next intake.',captcha_token:'synthetic-turnstile-token-not-live'});
    expect(parsed?.payload.subject).toBe('Course interest - '+school.title);
  }
  expect(programmeSubject('x'.repeat(181),'Course Enquiry')).toBe('Course Enquiry');
  expect(programmeSubject('Accounting','Other')).toBe('Other');
});

it('offers optional passenger service practice from the aviation catalogue and keeps the return path',()=>{
  const {rerender}=render(<MemoryRouter><SchoolPage slug="aviation" catalogue/></MemoryRouter>);
  expect(screen.getByRole('link',{name:'Try passenger service practice'})).toHaveAttribute('href','/schools/aviation/labs');
  rerender(<MemoryRouter><SchoolPage slug="aviation" practice/></MemoryRouter>);
  expect(screen.getByRole('link',{name:'View aviation courses'})).toHaveAttribute('href','/schools/aviation/courses');
  expect(screen.getByRole('link',{name:'Study with us'})).toHaveAttribute('href','/study-with-us?school=aviation');
});
