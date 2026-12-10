import {cleanup,fireEvent,render,screen,within} from '@testing-library/react';
import {afterEach,describe,it,expect} from 'vitest';
import ManagedReleaseHandoff from '@/components/progression/ManagedReleaseHandoff';
import {managedRelease} from '@/lib/managedReleaseHandoff';
afterEach(cleanup);
const probeCount=managedRelease.steps.reduce((sum,s)=>sum+s.probes.length,0);
const seedProbeCount=managedRelease.steps.find(s=>s.id==='readiness-seed-grant')!.probes.length;
const comparisonText=`${seedProbeCount} changed markers · ${probeCount-seedProbeCount} unchanged`;
const report=(time:string,changed=false)=>JSON.stringify({version:managedRelease.version,checked_at:time,tenant_slug_count:1,checks:managedRelease.steps.flatMap(s=>s.probes.map(([,name])=>({step:s.id,object_name:name,status:changed&&s.id==='readiness-seed-grant'?'present_metadata_only':'missing'})))});
function open(){
 render(<ManagedReleaseHandoff/>);
 const details=screen.getByLabelText('Managed database release handoff') as HTMLDetailsElement;
 details.open=true;
 return within(details);
}
describe('managed release dependency review workspace',()=>{
 it('imports complete reports, compares changes and keeps independent acceptance separate',()=>{
  const ui=open();
  const input=ui.getByLabelText('Import metadata-only JSON response');
  fireEvent.change(input,{target:{value:report('2026-12-09T19:38:00Z')}});
  fireEvent.click(ui.getByRole('button',{name:'Review metadata snapshot'}));
  fireEvent.click(ui.getByRole('button',{name:'Use current report as baseline'}));
  fireEvent.change(input,{target:{value:report('2026-12-09T21:00:00Z',true)}});
  fireEvent.click(ui.getByRole('button',{name:'Review metadata snapshot'}));
  expect(ui.getByText(comparisonText)).toBeInTheDocument();
  expect(ui.getAllByText('Independent acceptance required').length).toBeGreaterThan(0);
  fireEvent.click(ui.getByLabelText('Outstanding metadata or dependencies only'));
  expect(ui.queryByRole('heading',{name:/Internal readiness seed execute boundary/})).not.toBeInTheDocument();
  fireEvent.click(ui.getByRole('button',{name:'Clear snapshot'}));
  expect(ui.queryByText(comparisonText)).not.toBeInTheDocument();
  expect(ui.getByText(`${managedRelease.steps.length} of ${managedRelease.steps.length} steps.`,{exact:false})).toBeInTheDocument();
 });
 it('rejects a malformed import without displaying previously reviewed metadata',()=>{
  const ui=open();
  const input=ui.getByLabelText('Import metadata-only JSON response');
  fireEvent.change(input,{target:{value:report('2026-12-09T21:00:00Z')}});
  fireEvent.click(ui.getByRole('button',{name:'Review metadata snapshot'}));
  expect(ui.getByText('Missing objects',{exact:true})).toBeInTheDocument();
  fireEvent.change(input,{target:{value:'{"version":"unknown"}'}});
  fireEvent.click(ui.getByRole('button',{name:'Review metadata snapshot'}));
  expect(ui.getByRole('alert')).toHaveTextContent('No release status is inferred');
  expect(ui.queryByText('Missing objects',{exact:true})).not.toBeInTheDocument();
 });
});
