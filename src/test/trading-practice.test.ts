import {describe,expect,it} from 'vitest';
import {applyLab,newLab,positionPnl,STARTING_CREDITS} from '@/lib/tradingPractice';
import {educationScenarios,educationCatalog,matchesEducationCatalog} from '../../supabase/functions/_shared/education-contract';
import {financeAcademyTracks} from '@/lib/academyCatalog';
describe('synthetic finance academy contract',()=>{
 it('covers all twelve fictional instruments and rejects altered remote data',()=>{
  expect(educationScenarios).toHaveLength(12);expect(new Set(educationScenarios.map(x=>x.id)).size).toBe(12);
  expect(matchesEducationCatalog(educationCatalog())).toBe(true);
  expect(matchesEducationCatalog({...educationCatalog(),mode:'live'})).toBe(false);
  expect(matchesEducationCatalog({...educationCatalog(),extra:'unexpected'})).toBe(false);
  for(const id of ['investment-banking','capital-markets-prep','trading-lab','cfa-prep','frm-prep','islamic-finance'])expect(financeAcademyTracks.some(t=>t.id===id)).toBe(true);
 });
 it('uses integer credits, both-sided costs and contract multipliers for every scenario',()=>{
  for(const scenario of educationScenarios){
   let state=newLab(scenario.id);const opened=applyLab(state,{kind:'open',direction:'long',quantity:2});expect(opened.ok).toBe(true);state=opened.state;
   expect(applyLab(state,{kind:'open',direction:'long',quantity:1}).ok).toBe(false);
   expect(applyLab(state,{kind:'scenario',id:'fx'}).ok).toBe(false);
   state=applyLab(state,{kind:'step'}).state;
   const net=(scenario.prices[1]-scenario.prices[0])*scenario.multiplier*2-scenario.fee*4;
   expect(positionPnl(state)).toBe(net);
   state=applyLab(state,{kind:'close'}).state;
   expect(state.balance).toBe(STARTING_CREDITS+net);expect(state.history[0].net).toBe(net);expect(state.position).toBeNull();
   expect(applyLab(state,{kind:'close'}).ok).toBe(false);
  }
 });
 it('rejects oversized exposure, fractional or invalid quantities and unknown scenarios',()=>{
  const state=newLab('crypto');
  for(const quantity of [0,-1,1.5,Infinity,100,101])expect(applyLab(state,{kind:'open',direction:'short',quantity}).ok).toBe(false);
  expect(applyLab(state,{kind:'scenario',id:'unknown'}).ok).toBe(false);
 });
 it('short price movement is distinct, and reset clears all fictional results',()=>{
  let state=newLab('equity');state=applyLab(state,{kind:'open',direction:'short',quantity:1}).state;state=applyLab(state,{kind:'step'}).state;expect(positionPnl(state)).toBe(-150);state=applyLab(state,{kind:'close'}).state;expect(state.balance).toBe(STARTING_CREDITS-150);
  expect(applyLab(state,{kind:'reset'}).state).toEqual(newLab('equity'));
 });
});
