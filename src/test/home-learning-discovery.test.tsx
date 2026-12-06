import {cleanup, fireEvent, render, screen} from '@testing-library/react';
import {MemoryRouter, Route, Routes, useLocation, useNavigate} from 'react-router-dom';
import {afterEach, expect, it, vi} from 'vitest';
import PromoHome from '@/pages/promo/PromoHome';

vi.mock('@/components/PublicNav', () => ({default: () => null}));
vi.mock('@/components/PublicFooter', () => ({default: () => null}));
vi.mock('@/components/Seo', () => ({default: () => null}));
vi.mock('@/components/promo/LearningHero', () => ({default: () => null}));
afterEach(cleanup);

function RouteProbe() {
  const location = useLocation(), navigate = useNavigate();
  return <><p data-testid="home-address">{location.pathname + location.search + location.hash}</p><button onClick={() => navigate(-1)}>Back to discovery</button></>;
}
const mount = (address = '/') => render(<MemoryRouter initialEntries={[address]}>
  <Routes><Route path="/" element={<PromoHome />}/><Route path="/tech-academy" element={<h1>Technology course details</h1>}/></Routes>
  <RouteProbe/>
</MemoryRouter>);

it('finds a learning area by words in any order across its title and description', () => {
  mount();
  const search = screen.getByRole('searchbox', {name: 'Search learning areas'});
  fireEvent.change(search, {target: {value: '  CLOUD   Ｐｙｔｈｏｎ  '}});
  expect(screen.getByRole('link', {name: /Technology Academy AI/})).toHaveAttribute('href', '/tech-academy');
  expect(screen.getByRole('status')).toHaveTextContent('1 matching learning area');
  expect(screen.queryByRole('heading', {name: 'German Courses'})).toBeNull();
  fireEvent.change(search, {target: {value: 'Python cloud'}});
  expect(screen.getByRole('heading', {name: 'Technology Academy'})).toBeInTheDocument();
  fireEvent.change(search, {target: {value: 'Python cloud impossible'}});
  expect(screen.getByRole('status')).toHaveTextContent('0 matching learning areas');
});

it('combines subject and text filters, then restores discovery and keyboard focus after no matches', () => {
  mount();
  const search = screen.getByRole('searchbox', {name: 'Search learning areas'});
  fireEvent.click(screen.getByRole('button', {name: 'Languages'}));
  fireEvent.change(search, {target: {value: 'practice IELTS'}});
  expect(screen.getByRole('link', {name: /IELTS Preparation Academic/})).toHaveAttribute('href', '/ielts-preparation');
  expect(screen.getByRole('status')).toHaveTextContent('1 matching learning area');
  fireEvent.change(search, {target: {value: 'Python cloud'}});
  expect(screen.queryByRole('heading', {name: 'Technology Academy'})).toBeNull();
  fireEvent.click(screen.getByRole('button', {name: 'Show all learning areas'}));
  expect(search).toHaveValue('');
  expect(search).toHaveFocus();
  expect(screen.getByRole('button', {name: 'All subjects'})).toHaveAttribute('aria-pressed', 'true');
  expect(screen.getByRole('heading', {name: 'Technology Academy'})).toBeInTheDocument();
  expect(screen.getByRole('status')).toHaveTextContent('Explore all learning areas');
});

it('restores shared subject and search choices after opening details, browser back and a fresh load', async () => {
  const initial = mount('/?q=cloud+Python&area=career-skills&utm_source=centre#study');
  expect(screen.getByRole('searchbox', {name: 'Search learning areas'})).toHaveValue('cloud Python');
  expect(screen.getByRole('button', {name: 'Career skills'})).toHaveAttribute('aria-pressed', 'true');
  expect(screen.getByRole('status')).toHaveTextContent('1 matching learning area');
  fireEvent.click(screen.getByRole('link', {name: /Technology Academy AI/}));
  expect(await screen.findByRole('heading', {name: 'Technology course details'})).toBeInTheDocument();
  expect(screen.getByTestId('home-address')).toHaveTextContent('/tech-academy');
  fireEvent.click(screen.getByRole('button', {name: 'Back to discovery'}));
  expect(await screen.findByRole('searchbox', {name: 'Search learning areas'})).toHaveValue('cloud Python');
  expect(screen.getByRole('button', {name: 'Career skills'})).toHaveAttribute('aria-pressed', 'true');
  const restoredAddress = screen.getByTestId('home-address').textContent!;
  expect(restoredAddress).toBe('/?q=cloud+Python&area=career-skills&utm_source=centre#study');
  initial.unmount();
  mount(restoredAddress);
  expect(screen.getByRole('searchbox', {name: 'Search learning areas'})).toHaveValue('cloud Python');
  expect(screen.getByRole('status')).toHaveTextContent('1 matching learning area');
});

it('keeps campaign and hash context while updating filters, clearing and restoring the prior subject', () => {
  mount('/?utm_campaign=launch#study');
  const search = screen.getByRole('searchbox', {name: 'Search learning areas'});
  fireEvent.click(screen.getByRole('button', {name: 'Languages'}));
  fireEvent.change(search, {target: {value: 'practice IELTS'}});
  const address = new URL(screen.getByTestId('home-address').textContent!, 'https://example.invalid');
  expect(address.searchParams.get('area')).toBe('languages');
  expect(address.searchParams.get('q')).toBe('practice IELTS');
  expect(address.searchParams.get('utm_campaign')).toBe('launch');
  expect(address.hash).toBe('#study');
  fireEvent.click(screen.getByRole('button', {name: 'Clear learning filters'}));
  expect(search).toHaveValue(''); expect(search).toHaveFocus();
  expect(screen.getByTestId('home-address')).toHaveTextContent('/?utm_campaign=launch#study');
  fireEvent.click(screen.getByRole('button', {name: 'Back to discovery'}));
  expect(search).toHaveValue('practice IELTS');
  expect(screen.getByRole('button', {name: 'Languages'})).toHaveAttribute('aria-pressed', 'true');
});

it('bounds shared and entered queries and safely recovers an unknown subject filter', () => {
  mount('/?q=' + 'a'.repeat(180) + '&area=unknown&utm_source=centre#study');
  const search = screen.getByRole('searchbox', {name: 'Search learning areas'});
  expect(search).toHaveValue('a'.repeat(120));
  expect(search).toHaveAttribute('maxlength', '120');
  expect(screen.getByRole('button', {name: 'All subjects'})).toHaveAttribute('aria-pressed', 'true');
  fireEvent.change(search, {target: {value: 'b'.repeat(180)}});
  expect(new URL(screen.getByTestId('home-address').textContent!, 'https://example.invalid').searchParams.get('q')).toHaveLength(120);
  fireEvent.click(screen.getByRole('button', {name: 'Clear learning filters'}));
  expect(screen.getByTestId('home-address')).toHaveTextContent('/?utm_source=centre#study');
  expect(search).toHaveFocus();
});

it('puts discovery before the optional launch guide while retaining its exact first-course destinations', () => {
  mount();
  const guide = screen.getByText('First courses and launch phases', {exact: false}).closest('details')!;
  const search = screen.getByRole('searchbox', {name: 'Search learning areas'});
  expect(guide).not.toHaveAttribute('open');
  expect(screen.getByRole('heading', {name: 'Our first courses'})).not.toBeVisible();
  expect(search.compareDocumentPosition(guide) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  for (const path of ['/tuition', '/qualifications?phase=1', '/finance-academy#acca-prep', '/ielts-preparation', '/tech-academy#certification-prep']) {
    expect(guide.querySelector(`a[href="${path}"]`)).not.toBeNull();
  }
  expect(guide).toHaveTextContent('Coming in Phase 2');
});

it.each(['#phase-one', '#phase-one-title'])('opens the launch guide for its existing %s deep link', hash => {
  const original = HTMLElement.prototype.scrollIntoView;
  HTMLElement.prototype.scrollIntoView = vi.fn();
  try {
    mount('/' + hash);
    expect(screen.getByText('First courses and launch phases', {exact: false}).closest('details')).toHaveAttribute('open');
    expect(screen.getByRole('heading', {name: 'Our first courses'})).toBeInTheDocument();
    expect(HTMLElement.prototype.scrollIntoView).toHaveBeenCalledWith({block: 'start'});
  } finally {
    HTMLElement.prototype.scrollIntoView = original;
  }
});
