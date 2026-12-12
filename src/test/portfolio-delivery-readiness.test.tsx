import {afterEach,describe,it,expect} from 'vitest';
import {cleanup,fireEvent,render,screen,within} from '@testing-library/react';
import {portfolioPhases,portfolioDeliveryEvidence} from '@/lib/portfolioDeliveryPhases';
import {baselineChecks,type ReadinessCheck,type ReadinessIntegration} from '@/lib/readiness';
import PortfolioDeliveryReadiness from '@/components/progression/PortfolioDeliveryReadiness';

afterEach(cleanup);
const now=Date.parse('2026-12-12T12:00:00Z');
const check=(check_key:string,extra:Partial<ReadinessCheck>={}):ReadinessCheck=>({id:'check-'+check_key,tenant_id:'centre',check_key,status:'pass',checked_by:'reviewer',checked_at:'2026-12-12T11:00:00Z',valid_until:'2026-12-13T00:00:00Z',evidence_reference:'synthetic-evidence',...extra} as ReadinessCheck);
const provider=(integration_key:string,extra:Partial<ReadinessIntegration>={}):ReadinessIntegration=>({id:'provider-'+integration_key,tenant_id:'centre',integration_key,status:'healthy',last_health_at:'2026-12-12T11:00:00Z',...extra} as ReadinessIntegration);
describe('portfolio delivery evidence',()=>{
 it('maps every observed check and provider once with ordered prerequisites and every legacy baseline represented',()=>{
  expect(portfolioPhases.map(p=>p.id)).toEqual(Array.from({length:13},(_,i)=>'P'+i));
  const checks=portfolioPhases.flatMap(p=>p.checks),providers=portfolioPhases.flatMap(p=>p.providers);
  expect(checks).toHaveLength(42);expect(new Set(checks).size).toBe(42);
  expect(providers).toHaveLength(20);expect(new Set(providers).size).toBe(20);
  expect(checks).toEqual(expect.arrayContaining(baselineChecks));
  for(const [i,p] of portfolioPhases.entries())expect(p.depends.every(d=>portfolioPhases.slice(0,i).some(x=>x.id===d))).toBe(true);
 });
 it('fails closed on missing, expired, future and pending evidence, and preserves unknown keys',()=>{
  const report=portfolioDeliveryEvidence([check('full_migration_replay'),check('tenant_role_isolation',{valid_until:'2026-12-12T10:00:00Z'}),check('ci_main_green',{status:'pending'}),check('future_check')],[provider('stemcoach_sso',{last_health_at:'2026-12-12T13:00:00Z'}),provider('stemcoach_progress_sync'),provider('unknown_provider')],now);
  const gates=report.phases.flatMap(p=>p.gates);
  expect(gates.find(g=>g.key==='full_migration_replay')?.state).toBe('current');
  expect(gates.find(g=>g.key==='tenant_role_isolation')?.state).toBe('outstanding');
  expect(gates.find(g=>g.key==='ci_main_green')?.state).toBe('outstanding');
  expect(gates.find(g=>g.key==='stemcoach_sso')?.state).toBe('outstanding');
  expect(gates.find(g=>g.key==='stemcoach_progress_sync')?.state).toBe('current');
  expect(gates.find(g=>g.key==='apple_app_store')?.state).toBe('missing');
  expect(report.unmappedChecks.map(c=>c.check_key)).toEqual(['future_check']);
  expect(report.unmappedProviders.map(p=>p.integration_key)).toEqual(['unknown_provider']);
  expect(gates.filter(g=>g.state==='current')).toHaveLength(2);
 });
 it('keeps phase-specific acceptance visible when filtering current records and exposes unmapped records',()=>{
  render(<PortfolioDeliveryReadiness checks={[check('full_migration_replay'),check('future_check')]} integrations={[]} now={now}/>);
  expect(screen.getAllByRole('article')).toHaveLength(13);
  expect(screen.getByRole('region',{name:'Unmapped readiness records'})).toHaveTextContent('future check');
  fireEvent.change(screen.getByRole('combobox',{name:'Portfolio workstream'}),{target:{value:'P0'}});
  const area=screen.getByRole('article',{name:'P0 Production security and CI'});
  expect(screen.getAllByRole('article')).toHaveLength(1);
  expect(within(area).getByRole('link',{name:'full migration replay'})).toHaveAttribute('href','#readiness-check-check-full_migration_replay');
  fireEvent.click(screen.getByRole('button',{name:'Outstanding records only'}));
  expect(within(area).queryByText('full migration replay')).not.toBeInTheDocument();
  expect(within(area).getByText('Separate acceptance required')).toBeVisible();
  expect(within(area).getByText('ci main green')).toBeVisible();
  fireEvent.click(screen.getByRole('button',{name:'Reset workstream filters'}));
  expect(screen.getAllByRole('article')).toHaveLength(13);
  expect(screen.getByRole('button',{name:'Outstanding records only'})).toHaveAttribute('aria-pressed','false');
 });
});
