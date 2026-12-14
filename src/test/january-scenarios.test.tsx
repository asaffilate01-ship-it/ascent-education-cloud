import {cleanup,fireEvent,render,screen,within} from '@testing-library/react';
import {afterEach,expect,it} from 'vitest';
import JanuaryScenarioPreview from '@/components/learning/JanuaryScenarioPreview';
import JanuaryWorksheetLibrary from '@/components/learning/JanuaryWorksheetLibrary';
import {januaryScenarios,scenarioFor,scenarioStep,type ScenarioDestination} from '@/lib/learning/januaryScenarios';
import {januaryPackLessons} from '@/lib/learning/januaryTeachingPack';
import {worksheetFor} from '@/lib/learning/januaryWorksheets';
afterEach(cleanup);
it('maps all 62 distinct original scenarios to exact existing lesson and worksheet references, with bounded reachable paths',()=>{
 expect(januaryPackLessons).toHaveLength(62);
 expect(januaryScenarios).toHaveLength(januaryPackLessons.length);
 expect(new Set(januaryScenarios.map(s=>s.lessonId)).size).toBe(januaryPackLessons.length);
 expect(januaryScenarios.map(s=>s.lessonId).sort()).toEqual(januaryPackLessons.map(l=>l.id).sort());
 for(const s of januaryScenarios){
  expect(januaryPackLessons.some(l=>l.id===s.lessonId)).toBe(true);
  expect(worksheetFor(s.lessonId)).toBeDefined();
  expect(s.steps.map(step=>step.id).sort()).toEqual(['challenge','start','support']);
  const reached=new Set<ScenarioDestination>();
  function walk(id:ScenarioDestination,path:ScenarioDestination[]){
   expect(path).not.toContain(id);
   expect(path.length).toBeLessThanOrEqual(3);reached.add(id);
   if(id==='complete'||id==='review')return;
   const step=scenarioStep(s,id)!;expect(step.prompt.length).toBeGreaterThan(10);
   expect(step.choices).toHaveLength(2);
   expect(new Set(step.choices.map(c=>c.text)).size).toBe(2);
   for(const choice of step.choices){expect(choice.feedback.length).toBeGreaterThan(20);walk(choice.next,[...path,id]);}
  }
  walk('start',[]);expect(reached).toEqual(new Set(['start','support','challenge','review','complete']));
 }
 expect(scenarioFor('not-a-lesson')).toBeUndefined();
});
it('branches to remediation, then transfer, with explicit check and reset controls',()=>{
 render(<JanuaryScenarioPreview lessonId="school-linear"/>);
 fireEvent.click(screen.getByRole('button',{name:'Preview interactive practice'}));
 expect(screen.getByRole('button',{name:'Check decision'})).toBeDisabled();
 fireEvent.click(screen.getByLabelText('55x = 115'));
 fireEvent.click(screen.getByRole('button',{name:'Check decision'}));
 expect(screen.getByRole('status')).toHaveTextContent('Review this explanation');
 fireEvent.click(screen.getByRole('button',{name:'Continue practice'}));
 expect(screen.getByRole('heading',{name:'Review the concept'})).toBeInTheDocument();
 fireEvent.click(screen.getByLabelText('15x = 75'));fireEvent.click(screen.getByRole('button',{name:'Check decision'}));fireEvent.click(screen.getByRole('button',{name:'Continue practice'}));
 expect(screen.getByRole('heading',{name:'Try the transfer question'})).toBeInTheDocument();
 fireEvent.click(screen.getByLabelText('x=5; 40+75=115'));fireEvent.click(screen.getByRole('button',{name:'Check decision'}));fireEvent.click(screen.getByRole('button',{name:'Continue practice'}));
 expect(screen.getByRole('heading',{name:'Practice path complete'})).toBeInTheDocument();
 expect(screen.getByText(/not evidence of an assessed grade or mastery/)).toBeInTheDocument();
 fireEvent.click(screen.getByRole('button',{name:'Restart scenario'}));
 expect(screen.getByRole('button',{name:'Check decision'})).toBeDisabled();
});
it('integrates scenario filter with the existing worksheet selector and clears state on selection',()=>{
 const v=render(<JanuaryWorksheetLibrary/>);
 fireEvent.click(screen.getByText(/Original practice worksheets/));
 fireEvent.click(screen.getByLabelText(/Only resources with interactive scenarios/));
 const select=screen.getByLabelText('Companion worksheet');
 expect(within(select).getAllByRole('option')).toHaveLength(14);
 fireEvent.change(select,{target:{value:'school-linear'}});
 const region=screen.getByRole('region',{name:'Interactive practice scenario'});
 fireEvent.click(within(region).getByRole('button',{name:'Preview interactive practice'}));
 v.rerender(<JanuaryWorksheetLibrary disabled/>);
 expect(within(region).getByRole('button',{name:'Check decision'})).toBeDisabled();
 expect(within(region).getByRole('button',{name:'Restart scenario'})).toBeDisabled();
 v.rerender(<JanuaryWorksheetLibrary/>);
 fireEvent.change(select,{target:{value:'school-physics'}});
 expect(screen.getByRole('button',{name:'Preview interactive practice'})).toBeInTheDocument();
 expect(screen.queryByRole('heading',{name:'Start with the situation'})).toBeNull();
});
