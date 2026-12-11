import {afterEach,describe,it,expect} from 'vitest';
import {cleanup,fireEvent,render,screen,within} from '@testing-library/react';
import {useState} from 'react';
import {WorkspaceSectionSwitcher,WorkspaceSectionPanel} from '@/components/layout/WorkspaceSectionSwitcher';
afterEach(cleanup);
const items=[{id:'overview',label:'Overview',description:'Centre summary'},{id:'proposal',label:'Proposal',description:'Draft terms'}];
function Workspace(){
 const [active,setActive]=useState('overview');
 const [draft,setDraft]=useState('');
 return <><WorkspaceSectionSwitcher id="test-workspace" label="Workflow sections" items={items} active={active} onChange={setActive}/>
  <WorkspaceSectionPanel id="test-workspace-overview" active={active==='overview'}><p>Centre summary panel</p></WorkspaceSectionPanel>
  <WorkspaceSectionPanel id="test-workspace-proposal" active={active==='proposal'}><label>Draft name<input value={draft} onChange={e=>setDraft(e.target.value)}/></label></WorkspaceSectionPanel></>;
}
describe('responsive workspace section navigation',()=>{
 it('keeps desktop and mobile selections synchronized and preserves hidden draft state',()=>{
  render(<Workspace/>);
  const picker=screen.getByRole('combobox',{name:'Workflow sections'});
  const nav=screen.getByRole('navigation',{name:'Workflow sections'});
  expect(within(nav).getByRole('button',{name:'Overview'})).toHaveAttribute('aria-current','location');
  fireEvent.change(picker,{target:{value:'proposal'}});
  expect(within(nav).getByRole('button',{name:'Proposal'})).toHaveAttribute('aria-current','location');
  const field=screen.getByLabelText('Draft name');
  fireEvent.change(field,{target:{value:'Mirpur proposal'}});
  fireEvent.click(within(nav).getByRole('button',{name:'Overview'}));
  expect(field).not.toBeVisible();
  expect(picker).toHaveValue('overview');
  fireEvent.change(picker,{target:{value:'proposal'}});
  expect(field).toBeVisible();expect(field).toHaveValue('Mirpur proposal');
  expect(within(nav).getByRole('button',{name:'Proposal'})).toHaveAttribute('aria-controls','test-workspace-proposal');
 });
});
