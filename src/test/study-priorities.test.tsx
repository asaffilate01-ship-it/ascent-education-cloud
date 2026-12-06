import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, useLocation, useNavigate } from 'react-router-dom';
import { afterEach, describe, it, expect, vi } from 'vitest';
import StudyPriorities from '@/pages/promo/StudyPriorities';
vi.mock('@/components/Seo', () => ({ default: () => null }));
vi.mock('@/components/StudySavingsCalculator', () => ({default: () => <div>Study cost calculator<label>Calculator estimate<input defaultValue="" /></label></div>}));
afterEach(cleanup);
function RouteProbe(){
  const location=useLocation(),navigate=useNavigate();
  return <><p data-testid="study-address">{location.pathname+location.search+location.hash}</p><button type="button" onClick={()=>navigate(-1)}>Go back one step</button></>;
}
function mount(address:string){
  return render(<MemoryRouter initialEntries={[address]}><StudyPriorities/><RouteProbe/></MemoryRouter>);
}
describe('study priorities discovery', () => {
  it('finds science tuition and funded enquiries without presenting guaranteed funding', () => {
    render(<MemoryRouter><StudyPriorities /></MemoryRouter>);
    fireEvent.change(screen.getByLabelText('Search subjects and training'), { target: { value: 'chemistry' } });
    expect(screen.getByRole('heading', { name: 'Subject tuition' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'OTHM qualifications' })).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Search subjects and training'), { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: 'Funding' }));
    expect(screen.getByText('2 matching options')).toHaveAttribute('role', 'status');
    expect(screen.getByText(/Scheme, provider approval, eligibility/)).toBeInTheDocument();
    expect(screen.getAllByText('Canada', { exact: true }).length).toBeGreaterThan(0);
  });
  it('keeps shareable filters and unrelated parameters, restores focus on clear and supports browser back',()=>{
    mount('/study?q=chemistry&category=School+tuition&utm_source=centre#study-options');
    const search=screen.getByRole('searchbox',{name:'Search subjects and training'});
    expect(search).toHaveValue('chemistry');
    const directory=screen.getByRole('region',{name:'Find a study option'});
    expect(within(directory).getAllByRole('article')).toHaveLength(1);
    expect(within(directory).getByRole('article',{name:'Subject tuition'})).toBeInTheDocument();
    fireEvent.change(search,{target:{value:'no-matching-subject'}});
    expect(screen.getByRole('heading',{name:'No matching study options'})).toBeInTheDocument();
    expect(screen.getByTestId('study-address').textContent).toContain('utm_source=centre#study-options');
    fireEvent.click(within(directory).getByRole('button',{name:'Clear filters'}));
    expect(search).toHaveValue('');expect(search).toHaveFocus();
    expect(screen.getByTestId('study-address')).toHaveTextContent('/study?utm_source=centre#study-options');
    fireEvent.click(screen.getByRole('button',{name:'Funding'}));
    expect(screen.getByText('2 matching options')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button',{name:'Go back one step'}));
    expect(screen.getByRole('button',{name:'All'})).toHaveAttribute('aria-pressed','true');
    expect(within(directory).getAllByRole('article')).toHaveLength(12);
  });
  it('bounds query input, safely resets an unknown category and leaves campaign context intact',()=>{
    mount('/study?q='+('a'.repeat(180))+'&category=Unknown&utm_campaign=launch#study-options');
    const search=screen.getByRole('searchbox',{name:'Search subjects and training'});
    expect(search).toHaveValue('a'.repeat(120));expect(search).toHaveAttribute('maxlength','120');
    expect(screen.getByRole('button',{name:'All'})).toHaveAttribute('aria-pressed','true');
    fireEvent.change(search,{target:{value:'b'.repeat(180)}});
    const address=new URL(screen.getByTestId('study-address').textContent||'','https://example.invalid');
    expect(address.searchParams.get('q')).toHaveLength(120);expect(address.hash).toBe('#study-options');
    fireEvent.click(screen.getByRole('button',{name:'Clear filters'}));
    expect(screen.getByTestId('study-address')).toHaveTextContent('/study?utm_campaign=launch#study-options');
    expect(search).toHaveFocus();
  });
  it('retains every first-launch destination in the optional guide alongside phase-labelled results',()=>{
    mount('/study');
    const guide=screen.getByText('First courses and launch phases',{exact:false}).closest('details');
    expect(guide).not.toHaveAttribute('open');
    fireEvent.click(screen.getByRole('button',{name:'Phase 1 courses'}));
    const directory=screen.getByRole('region',{name:'Find a study option'});
    expect(within(directory).getAllByRole('article')).toHaveLength(6);
    expect(within(directory).getAllByRole('link',{name:/View course details:/})).toHaveLength(6);
    expect(guide?.querySelector('a[href="/tuition"]')).not.toBeNull();
    expect(guide?.querySelector('a[href="/qualifications?phase=1"]')).not.toBeNull();
    expect(guide?.querySelector('a[href="/finance-academy#acca-prep"]')).not.toBeNull();
    expect(guide?.querySelector('a[href="/ielts-preparation"]')).not.toBeNull();
    expect(guide?.querySelector('a[href="/tech-academy#certification-prep"]')).not.toBeNull();
    expect(guide).toHaveTextContent('Coming in Phase 2');
  });
  it('loads the optional calculator only on opening its guide and retains entered figures across close and reopen', async () => {
    mount('/study');
    const guide = screen.getByText('More about delivery, languages and progression', {exact: false}).closest('details')!;
    expect(screen.queryByText('Study cost calculator')).toBeNull();
    guide.open = true; fireEvent(guide, new Event('toggle'));
    const estimate = await screen.findByLabelText('Calculator estimate');
    fireEvent.change(estimate, {target: {value: '2500'}});
    guide.open = false; fireEvent(guide, new Event('toggle'));
    guide.open = true; fireEvent(guide, new Event('toggle'));
    expect(screen.getByLabelText('Calculator estimate')).toBe(estimate);
    expect(estimate).toHaveValue('2500');
  });
  it.each(['#technology-training', '#accounting-finance', '#european-languages', '#study-costs'])('opens the delivery guide and loads its calculator for %s', async hash => {
    const original = HTMLElement.prototype.scrollIntoView;
    const scroll = vi.fn();
    HTMLElement.prototype.scrollIntoView = scroll;
    try {
      mount('/study' + hash);
      expect(screen.getByText('More about delivery, languages and progression', {exact: false}).closest('details')).toHaveAttribute('open');
      expect(await screen.findByLabelText('Calculator estimate')).toBeInTheDocument();
      expect(scroll).toHaveBeenCalledWith({block: 'start'});
      expect(scroll.mock.contexts[0]).toBe(document.getElementById(hash.slice(1)));
    } finally {
      HTMLElement.prototype.scrollIntoView = original;
    }
  });
});
