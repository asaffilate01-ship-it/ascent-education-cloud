// Only match verified Entra object IDs; never infer attendance from email or display name.
import {graphUrl} from './teams-recordings.mjs';
const uuid=/^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i;
const date=v=>typeof v==='string'&&/(Z|[+-]\d\d:\d\d)$/i.test(v)?Date.parse(v):NaN;
async function pages(get,base){
 const path=new URL(base).pathname,seen=new Set(),items=[];
 let next=base;
 while(next){
  if(seen.has(next)||seen.size>=50)throw Error('attendance_pagination_limit');
  seen.add(next);const page=await get(graphUrl(next,path));
  if(!Array.isArray(page.value))throw Error('invalid_attendance_response');
  items.push(...page.value);if(items.length>10000)throw Error('attendance_record_limit');
  next=page['@odata.nextLink'];
 }
 return items;
}
export function matchedEvidence(session,roster,records,msTenant){
 const start=date(session.starts_at),end=date(session.ends_at);
 if(!Number.isFinite(start)||!Number.isFinite(end)||end<=start||!uuid.test(msTenant)||!Array.isArray(roster)||roster.length>300)throw Error('invalid_attendance_scope');
 const mapping=new Map(),ids=new Set();
 for(const r of roster){if(!uuid.test(r.entra_id)||!uuid.test(r.student_id)||mapping.has(r.entra_id.toLowerCase())||ids.has(r.student_id))throw Error('ambiguous_student_mapping');mapping.set(r.entra_id.toLowerCase(),r.student_id);ids.add(r.student_id);}
 const intervals=new Map();
 for(const r of records){
  const identity=r.identity;
  if(!uuid.test(identity?.id||'')||identity.tenantId&&identity.tenantId.toLowerCase()!==msTenant.toLowerCase())continue;
  const student=mapping.get(identity.id.toLowerCase());if(!student)continue;
  if(!Array.isArray(r.attendanceIntervals))throw Error('invalid_attendance_intervals');
  const list=intervals.get(student)||[];
  for(const interval of r.attendanceIntervals){
   const a=date(interval.joinDateTime),b=date(interval.leaveDateTime);
   if(!Number.isFinite(a)||!Number.isFinite(b)||b<a)throw Error('invalid_attendance_interval');
   const x=Math.max(a,start),y=Math.min(b,end);if(y>x)list.push([x,y]);
  }
  intervals.set(student,list);
 }
 return [...intervals].map(([student_id,list])=>{
  list.sort((a,b)=>a[0]-b[0]);let sum=0,left=0,right=0;
  for(const [a,b] of list){if(a>right){sum+=right-left;left=a;right=b;}else right=Math.max(right,b);}
  return {student_id,seconds:Math.floor((sum+right-left)/1000)};
 }).filter(r=>r.seconds>0);
}
export async function retrieveAttendance(get,claim,config){
 const {session:s,organiser,roster}=claim;
 if(s.tenant_id!==config.tenant||!uuid.test(s.id)||!uuid.test(organiser)||typeof s.join_url!=='string'||!s.join_url.startsWith('https://teams.microsoft.com/'))throw Error('invalid_attendance_scope');
 const root='https://graph.microsoft.com/v1.0/users/'+encodeURIComponent(organiser)+'/onlineMeetings';
 const query=new URL(root);query.searchParams.set('$filter',"JoinWebUrl eq '"+s.join_url.replaceAll("'","''")+"'");
 const meetings=await pages(get,query.href);
 if(meetings.length!==1||typeof meetings[0].id!=='string'||meetings[0].participants?.organizer?.identity?.user?.id?.toLowerCase()!==organiser.toLowerCase())throw Error('meeting_not_found_or_ambiguous');
 const reportsRoot=root+'/'+encodeURIComponent(meetings[0].id)+'/attendanceReports';
 const reports=await pages(get,reportsRoot),start=date(s.starts_at),end=date(s.ends_at);
 const eligible=reports.filter(r=>typeof r.id==='string'&&date(r.meetingStartDateTime)>=start-20*60000&&date(r.meetingEndDateTime)<=end+30*60000&&date(r.meetingEndDateTime)>start&&date(r.meetingStartDateTime)<end&&date(r.meetingEndDateTime)>=date(r.meetingStartDateTime));
 if(!eligible.length)throw Error('attendance_report_not_ready');
 const records=[];
 for(const report of [...new Map(eligible.map(r=>[r.id,r])).values()]){
  records.push(...await pages(get,reportsRoot+'/'+encodeURIComponent(report.id)+'/attendanceRecords'));
  if(records.length>10000)throw Error('attendance_record_limit');
 }
 return matchedEvidence(s,roster,records,config.msTenant);
}
