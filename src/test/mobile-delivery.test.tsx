import {describe,expect,it,vi,afterEach} from 'vitest';
import {cleanup,render,screen,fireEvent} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import {classTiming} from '@/lib/classTiming';
import {nativeTabs,nativeSection} from '@/lib/nativeTabs';
import {revisionPlan} from '@/lib/revisionPlan';
import RevisionSession from '@/components/student/RevisionSession';
import {classEvidenceRows,studentToolEvidenceResponse} from '../../supabase/functions/_shared/unipathway-student-read-tools';
import {studyEvidencePath,readStudyEvidence} from '@/lib/studyEvidence';
import {KNOWN_UNIPATHWAY_ROLES,verifiedRoleMemberships} from '@/lib/roleMembership';
import {readFileSync} from 'node:fs';
import DeliveryChecks from '@/components/DeliveryChecks';

const mock=vi.hoisted(()=>({role:'centre_director',read:vi.fn()}));
vi.mock('@/contexts/AuthContext',()=>({useAuth:()=>({user:{id:'user',tenantId:'centre',role:mock.role,roles:[mock.role]}})}));
vi.mock('@/lib/db',()=>({db:{from:(table:string)=>{
 const q={select:()=>q,eq:(key:string,value:string)=>{if(key==='tenant_id'&&value!=='centre')throw Error();return q;},is:()=>q,abortSignal:()=>mock.read(table)};
 return q;
}}}));
afterEach(()=>{cleanup();mock.read.mockReset();mock.role='centre_director';});
const now='2026-12-28T10:00:00Z';
const session={id:'s1',tenant_id:'t',module_id:'m',starts_at:'2026-12-28T15:10:00+05:00',ends_at:'2026-12-28T16:10:00+05:00',status:'scheduled',title:'Lesson'};
const lesson={id:'l',tenant_id:'t',module_id:'m',position:1,revision:2,status:'published' as const,title:'Lesson'};
const saved={lesson_id:'l',revision:2,updated_at:'2026-01-01T00:00:00Z',completed:true,position_seconds:3};

describe('Mobile learning and centre operations',()=>{
 it('provides distinct native routes and excludes other centre memberships',()=>{
  const app=readFileSync('src/App.tsx','utf8');
  for(const role of KNOWN_UNIPATHWAY_ROLES){
   expect(()=>verifiedRoleMemberships([{role,tenant_id:'other'}],'centre')).toThrow();
   expect(verifiedRoleMemberships([{role,tenant_id:role==='superadmin'?null:'centre'}],'centre')).toEqual([role]);
  }
  for(const role of ['student','parent_guardian','centre_director','lecturer'] as const){
   const paths=nativeTabs(role,[]).map(t=>t.path);
   expect(new Set(paths).size).toEqual(5);
   for(const path of paths)expect(app).toContain('path="'+path+'"');
  }
  expect(nativeSection('student','/student/assignments')).toBe('/student/courses');
  expect(nativeSection('lecturer','/student/assignments')).toBeUndefined();
 });
 it('uses zoned class bounds without assuming the student can join',()=>{
  expect(classTiming(session.starts_at,session.ends_at,Date.parse(now))).toBe('Starts in 10m');
  expect(classTiming(session.starts_at,session.ends_at,Date.parse(session.starts_at))).toBe('Scheduled time in progress');
  expect(classTiming(session.starts_at,session.ends_at,Date.parse(session.ends_at))).toBe('Check timetable');
 });
 it('removes credentials and verifies every timetable receipt before linking',()=>{
  const rows=classEvidenceRows([{...session,join_url:'private'}],'t',['m'],now);
  expect(rows[0]).not.toHaveProperty('join_url');
  for(const tool of ['list_my_next_class','list_my_timetable'] as const){
   const v=studentToolEvidenceResponse(tool,rows,now,'Check access');
   const evidence=readStudyEvidence(v,tool);
   expect(evidence.sourceRefs[0]).toEqual({recordType:'live_class_sessions',recordId:'s1'});
   expect(studyEvidencePath(tool,evidence.items[0])).toBe('/student/classroom?module=m&session=s1');
   expect(()=>readStudyEvidence({...v,items:[{...rows[0],join_url:'unsafe'}]},tool)).toThrow();
  }
  for(const change of [{tenant_id:'other'},{module_id:'other'},{status:'cancelled'},{ends_at:now},{starts_at:'2026-02-30T12:00:00Z'},{starts_at:'2026-12-28T12:00:00'}])
   expect(()=>classEvidenceRows([{...session,...change}],'t',['m'],now)).toThrow();
  expect(()=>classEvidenceRows([session,session],'t',['m'],now)).toThrow();
 });
 it('restricts recall to completed current revisions and supports Urdu review',()=>{
  for(const change of [{revision:1},{completed:false},{updated_at:'invalid'}])
   expect(revisionPlan([lesson],[{...saved,...change}],Date.parse(now))).toEqual([]);
  render(<MemoryRouter><RevisionSession lessons={[lesson]} progress={[saved]}/></MemoryRouter>);
  fireEvent.click(screen.getByText(/Quick revision/));
  fireEvent.click(screen.getByText('اردو'));
  fireEvent.click(screen.getByText('دوبارہ پڑھیں'));
  expect(screen.getByRole('link',{name:'Lesson'})).toHaveAttribute('href','/student/lessons?module=m&lesson=l');
 });
 it('loads visible counts only on request and distinguishes denied counts from zero',async()=>{
  mock.read.mockImplementation(table=>table==='modules'?{error:true}:{count:0});
  render(<MemoryRouter><DeliveryChecks/></MemoryRouter>);
  expect(mock.read).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText('Check delivery records'));
  expect(await screen.findByRole('alert')).toHaveTextContent('unavailable');
  expect(screen.getAllByText('0')).toHaveLength(5);
 });
 it('keeps the director panel out of other roles',()=>{
  mock.role='lecturer';
  render(<MemoryRouter><DeliveryChecks/></MemoryRouter>);
  expect(screen.queryByText('Check delivery records')).toBeNull();
  expect(mock.read).not.toHaveBeenCalled();
 });
});
