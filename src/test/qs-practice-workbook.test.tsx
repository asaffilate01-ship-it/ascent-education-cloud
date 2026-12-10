import {cleanup,fireEvent,render,screen,within} from '@testing-library/react';
import {afterEach,describe,it,expect} from 'vitest';
import QSPracticeWorkbook from '@/components/construction/QSPracticeWorkbook';
afterEach(cleanup);
describe('QS practice workbook',()=>{
 it('renders all five items, updates the budget and recovers from invalid quantities',()=>{
  render(<QSPracticeWorkbook/>);
  const region=screen.getByRole('region',{name:'Multi-line BOQ and cost plan'});
  expect(within(region).getByText('PKR 332,723.40',{exact:true})).toBeInTheDocument();
  fireEvent.change(within(region).getByRole('spinbutton',{name:/^Fictional cost budget \(PKR\)$/}),{target:{value:'300000'}});
  expect(within(region).getByText('-PKR 32,723.40',{exact:true})).toBeInTheDocument();
  fireEvent.change(within(region).getByRole('spinbutton',{name:/^Excavation Quantity$/}),{target:{value:'0'}});
  expect(within(region).getByRole('alert')).toHaveTextContent('Totals unavailable');
  expect(within(region).getByRole('button',{name:'Copy practice summary'})).toBeDisabled();
  fireEvent.click(within(region).getByRole('button',{name:'Reset fictional workbook'}));
  expect(within(region).getByText('PKR 332,723.40',{exact:true})).toBeInTheDocument();
 });

 it('updates cost composition and the baseline delta without conflating a budget change',()=>{
  render(<QSPracticeWorkbook/>);
  const comparison=()=>screen.getByRole('region',{name:'Estimate comparison'});
  expect(within(comparison()).getByText('No cost change')).toBeInTheDocument();
  fireEvent.change(screen.getByRole('spinbutton',{name:/^Fictional cost budget \(PKR\)$/}),{target:{value:'100000'}});
  expect(within(comparison()).getByText('No cost change')).toBeInTheDocument();
  fireEvent.change(screen.getByRole('spinbutton',{name:/^Excavation Quantity$/}),{target:{value:'13'}});
  expect(within(comparison()).getAllByText('+PKR 1,800.00',{exact:true})).toHaveLength(2);
  expect(within(comparison()).getByText('7.0% of current estimate')).toBeInTheDocument();
  fireEvent.change(screen.getByRole('spinbutton',{name:/^Excavation Quantity$/}),{target:{value:'0'}});
  expect(screen.queryByRole('region',{name:'Estimate comparison'})).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button',{name:'Reset fictional workbook'}));
  expect(within(comparison()).getByText('No cost change')).toBeInTheDocument();
 });
});
