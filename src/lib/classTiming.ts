import {parseZonedAcademicTimestamp} from './academicTime';
export function classTiming(from:unknown,to:unknown,now:number){
 const start=parseZonedAcademicTimestamp(from),end=parseZonedAcademicTimestamp(to);
 if(start===null||end===null||start>=end||!Number.isFinite(now)||now>=end)return 'Check timetable';
 if(start<=now)return 'Scheduled time in progress';
 const minutes=Math.ceil((start-now)/60000);
 if(minutes>1440)return 'Upcoming class';
 const h=Math.floor(minutes/60),m=minutes%60;
 return 'Starts in '+[h&&h+'h',m&&m+'m'].filter(Boolean).join(' ');
}
