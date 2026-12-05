import {afterEach,expect,it} from 'vitest';
import {cleanup,fireEvent,render,screen} from '@testing-library/react';
import {StructuredDiagnosticFields,StructuredDiagnosticSummary} from '@/components/tuition/StructuredDiagnosticFields';

afterEach(cleanup);

it('captures a learner-specific task and response with optional observed support and next steps',()=>{
  let value='';
  const update=(next:string)=>{value=next;view.rerender(<StructuredDiagnosticFields learnerName="Aisha Khan" value={value} onChange={update}/>);};
  const view=render(<StructuredDiagnosticFields learnerName="Aisha Khan" value={value} onChange={update}/>);
  fireEvent.change(screen.getByLabelText('Task or question presented for Aisha Khan'),{target:{value:'Explain why 2/4 equals 1/2.'}});
  fireEvent.change(screen.getByLabelText('Learner response / demonstrated work for Aisha Khan'),{target:{value:'Aisha drew two of four equal parts and explained the relationship.'}});
  fireEvent.change(screen.getByLabelText('Support, prompts or resources used for Aisha Khan'),{target:{value:'One fraction strip prompt.'}});
  expect(value).toContain('Task or question presented:\nExplain why 2/4 equals 1/2.');
  expect(value).toContain('Learner response / demonstrated work:\nAisha drew two of four equal parts');
  expect(screen.getByText(/characters/)).toBeInTheDocument();
});

it('shows legacy free-text diagnostics as learner response without discarding them',()=>{
  render(<StructuredDiagnosticFields learnerName="Hamza Ali" value="Hamza solved the first two examples independently." onChange={()=>{}}/>);
  expect(screen.getByLabelText('Learner response / demonstrated work for Hamza Ali')).toHaveValue('Hamza solved the first two examples independently.');
});

it('renders a readable structured summary for lecturer review',()=>{
  render(<StructuredDiagnosticSummary value={'[UniPathway structured diagnostic v1]\nTask or question presented:\nSolve the example.\n\nLearner response / demonstrated work:\nThe learner showed each step.'}/>);
  expect(screen.getByText('Task or question presented')).toBeInTheDocument();
  expect(screen.getByText('The learner showed each step.')).toBeInTheDocument();
});
