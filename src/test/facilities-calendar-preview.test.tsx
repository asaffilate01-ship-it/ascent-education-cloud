import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import {cleanup,fireEvent,render,screen,within} from '@testing-library/react';
import FacilitiesReminderCalendar from '@/components/security/FacilitiesReminderCalendar';
import type {MaintenanceRow} from '@/lib/facilitiesMaintenance';

const row=(id:string,dueDate:string|null):MaintenanceRow=>({asset:{id,tenant_id:'private-centre',category:'extinguisher',asset_code:'PRIVATE-DEVICE',location:'PRIVATE-LOCATION',planned_inspection_date:'2026-12-05'},latest:null,dueDate,timing:'later',needsEvidence:true,recordedDefect:false});
const mount=(rows:MaintenanceRow[])=>{
 const {container}=render(<FacilitiesReminderCalendar rows={rows}/>);
 container.querySelector('details')!.open=true;
};
beforeEach(()=>{vi.useFakeTimers();vi.setSystemTime(new Date('2026-12-05T12:00:00Z'));});
afterEach(()=>{cleanup();vi.useRealTimers();});
describe('inspection calendar preview',()=>{
 it('shows grouped upcoming dates, expands the preview and changes the horizon',()=>{
  mount([row('a','2026-12-05'),row('b','2026-12-05'),...Array.from({length:9},(_,i)=>row('future-'+i,'2026-12-'+String(6+i).padStart(2,'0'))),row('old','2026-12-04'),row('none',null)]);
  const preview=screen.getByRole('region',{name:'Inspection calendar preview'});
  expect(screen.getByRole('status')).toHaveTextContent('11 scheduled inspections across 10 calendar dates');
  expect(within(preview).getByText('2 inspections')).toBeInTheDocument();
  expect(within(preview).getAllByRole('listitem')).toHaveLength(7);
  fireEvent.click(screen.getByRole('button',{name:'Show all 10 review dates'}));
  expect(within(preview).getAllByRole('listitem')).toHaveLength(10);
  fireEvent.change(screen.getByLabelText('Planning horizon'),{target:{value:'7'}});
  expect(screen.getByRole('status')).toHaveTextContent('9 scheduled inspections across 8 calendar dates');
  expect(within(preview).getAllByRole('listitem')).toHaveLength(7);
  expect(screen.queryByText('PRIVATE-DEVICE')).toBeNull();
 });
 it('refreshes the preview instead of exporting a stale day after midnight in Pakistan',()=>{
  mount([row('today','2026-12-05'),row('tomorrow','2026-12-06')]);
  vi.setSystemTime(new Date('2026-12-05T20:00:00Z'));
  fireEvent.click(screen.getByRole('button',{name:'Download inspection calendar (.ics)'}));
  expect(screen.getByRole('alert')).toHaveTextContent('Pakistan calendar date changed');
  expect(screen.getByRole('status')).toHaveTextContent('1 scheduled inspections across 1 calendar dates');
  expect(screen.queryByText('2026-12-05',{exact:true})).toBeNull();
 });
 it('disables export for empty or unverifiable dates',()=>{
  mount([row('a','2026-12-04')]);
  expect(screen.getByText(/No upcoming review dates/)).toBeInTheDocument();
  expect(screen.getByRole('button',{name:'Download inspection calendar (.ics)'})).toBeDisabled();
  cleanup();
  mount([row('a','2026-02-30')]);
  expect(screen.getByRole('alert')).toHaveTextContent('could not be verified');
  expect(screen.getByRole('button',{name:'Download inspection calendar (.ics)'})).toBeDisabled();
 });
});
