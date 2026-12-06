import test from 'node:test';import assert from 'node:assert/strict';
import {matchedEvidence,retrieveAttendance} from '../lib/teams-attendance.mjs';
const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const s={id:id(1),tenant_id:id(2),starts_at:'2026-11-30T12:00:00Z',ends_at:'2026-11-30T13:00:00Z',join_url:'https://teams.microsoft.com/l/meetup-join/test'};
const roster=[{student_id:id(3),entra_id:id(4)}];
const record=(a,b,identity={id:id(4),tenantId:id(9)})=>({identity,attendanceIntervals:[{joinDateTime:a,leaveDateTime:b}]});
test('clips and unions reconnect intervals; ignores other identities and tenant',()=>{
 const r=matchedEvidence(s,roster,[record('2026-11-30T11:55:00Z','2026-11-30T12:15:00Z'),record('2026-11-30T12:10:00Z','2026-11-30T12:30:00Z'),record('2026-11-30T12:50:00Z','2026-11-30T13:05:00Z'),record(s.starts_at,s.ends_at,{id:id(4),tenantId:id(8)}),record(s.starts_at,s.ends_at,{id:id(7)})],id(9));
 assert.deepEqual(r,[{student_id:id(3),seconds:2400}]);
 assert.deepEqual(matchedEvidence(s,roster,[],id(9)),[]);
 assert.throws(()=>matchedEvidence(s,[...roster,{student_id:id(5),entra_id:id(4)}],[],id(9)),/ambiguous/);
});
test('resolves organiser-owned meeting and bounded report pages, rejects unsafe cursor',async()=>{
 const claim={session:s,organiser:id(6),roster};const cfg={tenant:id(2),msTenant:id(9)};
 const get=async url=>{const p=new URL(url).pathname;
 if(p.endsWith('/onlineMeetings'))return {value:[{id:'m',participants:{organizer:{identity:{user:{id:id(6)}}}}}]};
 if(p.endsWith('/attendanceReports'))return {value:[{id:'r',meetingStartDateTime:s.starts_at,meetingEndDateTime:s.ends_at}]};
 return {value:[record(s.starts_at,s.ends_at)]};};
 assert.deepEqual(await retrieveAttendance(get,claim,cfg),[{student_id:id(3),seconds:3600}]);
 await assert.rejects(retrieveAttendance(async u=>({...await get(u),'@odata.nextLink':'https://evil.test/steal'}),claim,cfg),/unsafe_graph_url/);
 await assert.rejects(retrieveAttendance(async()=>({value:[]}),claim,cfg),/meeting_not_found/);
});
