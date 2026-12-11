import {afterEach,describe,it,expect,vi} from 'vitest';
import {cleanup,fireEvent,render,screen,within} from '@testing-library/react';
import {useEffect,useState} from 'react';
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

describe('deferred workspace loading',()=>{
 it('does not mount unopened data panels, retains visited panels, and resets on scope changes',()=>{
  const mount=vi.fn(),unmount=vi.fn();
  function DataPanel(){useEffect(()=>{mount();return()=>{unmount()}},[]);return <label>Evidence draft<input defaultValue=""/></label>}
  const view=render(<WorkspaceSectionPanel key="centre-a" id="evidence" active={false}><DataPanel/></WorkspaceSectionPanel>);
  expect(mount).not.toHaveBeenCalled();
  view.rerender(<WorkspaceSectionPanel key="centre-a" id="evidence" active={true}><DataPanel/></WorkspaceSectionPanel>);
  expect(mount).toHaveBeenCalledTimes(1);
  fireEvent.change(screen.getByLabelText('Evidence draft'),{target:{value:'review-reference'}});
  view.rerender(<WorkspaceSectionPanel key="centre-a" id="evidence" active={false}><DataPanel/></WorkspaceSectionPanel>);
  expect(unmount).not.toHaveBeenCalled();
  expect(screen.getByLabelText('Evidence draft')).not.toBeVisible();
  view.rerender(<WorkspaceSectionPanel key="centre-a" id="evidence" active={true}><DataPanel/></WorkspaceSectionPanel>);
  expect(screen.getByLabelText('Evidence draft')).toHaveValue('review-reference');
  view.rerender(<WorkspaceSectionPanel key="centre-b" id="evidence" active={false}><DataPanel/></WorkspaceSectionPanel>);
  expect(unmount).toHaveBeenCalledTimes(1);
  expect(screen.queryByLabelText('Evidence draft')).toBeNull();
 });
});
