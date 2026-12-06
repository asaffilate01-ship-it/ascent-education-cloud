import {describe,it,expect} from 'vitest';
import {readTutorialWorkspace,slotReceipt,tutorialStart,type TutorialSlot} from './ieltsTutorials';
const id=(n:number)=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const centre=id(1),actor=id(2);
const slot:TutorialSlot={id:id(3),tenant_id:centre,tutor_id:id(4),tutor_name:'Tutor',student_id:null,student_name:null,starts_at:'2030-01-01T09:00:00Z',ends_at:'2030-01-01T09:25:00Z',mode:'in_class',topic:'speaking',room:'Room 1',status:'open',revision:1};
const snapshot={tenant_id:centre,actor_id:actor,role:'student',enabled:true,eligible:true,slots:[slot],participants:[]};
describe('IELTS tutorial UI contract',()=>{
 it('validates exact Pakistan time, duration and booking state',()=>{
  expect(tutorialStart('2030-01-01T14:00',Date.parse('2029-12-31T00:00:00Z'))).toBe(slot.starts_at.replace('Z','.000Z'));
  expect(tutorialStart('2030-02-30T09:00',0)).toBeNull();
  expect(readTutorialWorkspace(snapshot,centre,actor,'student').slots).toHaveLength(1);
  expect(()=>readTutorialWorkspace({...snapshot,slots:[{...slot,ends_at:'2030-01-01T09:30:00Z'}]},centre,actor,'student')).toThrow();
  expect(slotReceipt({id:slot.id,tenant_id:centre,revision:2,status:'booked'},centre,slot.id,2,'booked')).toBe(true);
  expect(slotReceipt({id:slot.id,tenant_id:centre,revision:1,status:'booked'},centre,slot.id,2,'booked')).toBe(false);
 });
 it('rejects cross-centre or foreign learner reservations and unapproved snapshots',()=>{
  for(const value of [{...snapshot,slots:[{...slot,tenant_id:id(9)}]},{...snapshot,slots:[{...slot,status:'booked',student_id:id(9)}]},{...snapshot,slots:[{...slot,student_name:'Private learner'}]},{...snapshot,eligible:false},{...snapshot,enabled:false},{...snapshot,slots:[slot,slot]}]){
   expect(()=>readTutorialWorkspace(value,centre,actor,'student')).toThrow();
  }
 });
});
