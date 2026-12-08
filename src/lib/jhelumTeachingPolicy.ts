/** Proposed teaching operations rules — deterministic validation only, not live scheduling/entitlement enforcement. */
export type SessionTrack='school_tuition'|'acca_prep'|'ielts_prep'|'tech_cert_prep'|'othm'|'qualifi';
export type AttendanceMode='in_person'|'hybrid'|'online';
export const KARACHI_TIME_ZONE='Asia/Karachi' as const;
export const DAY_START_MINUTES=8*60;
export const DAY_END_MINUTES=21*60;
export function lessonMinutes(track:SessionTrack):45|90{
 return track==='school_tuition'?45:90;
}
export function validateTeachingSlot(input:{
 track:SessionTrack; startMinutes:number; endMinutes:number;
 tutorQualified:boolean; tutorAvailable:boolean; equipmentReady:boolean;
 mode:AttendanceMode; physicalSeats:number; roomCapacity:number;
 onlineSeats:number; onlineCapacity:number;
}):{valid:boolean;reasons:string[]}{
 const reasons:string[]=[];
 if(!Number.isInteger(input.startMinutes)||!Number.isInteger(input.endMinutes)||
 input.startMinutes<DAY_START_MINUTES||input.endMinutes>DAY_END_MINUTES||
 input.endMinutes-input.startMinutes!==lessonMinutes(input.track))reasons.push('outside_hours_or_wrong_duration');
 if(!input.tutorQualified)reasons.push('tutor_not_approved_for_subject_level');
 if(!input.tutorAvailable)reasons.push('tutor_unavailable');
 if(!input.equipmentReady)reasons.push('required_lab_equipment_missing');
 if([input.physicalSeats,input.roomCapacity,input.onlineSeats,input.onlineCapacity].some(x=>!Number.isInteger(x)||x<0))
 reasons.push('invalid_capacity');
 else {
  if(input.physicalSeats>input.roomCapacity)reasons.push('room_capacity_exceeded');
  if(input.onlineSeats>input.onlineCapacity)reasons.push('online_capacity_exceeded');
  if(input.mode==='online'&&input.physicalSeats!==0)reasons.push('physical_seats_in_online_class');
  if(input.mode==='in_person'&&input.onlineSeats!==0)reasons.push('online_seats_in_person_class');
  if(input.physicalSeats+input.onlineSeats===0)reasons.push('empty_class');
 }
 return {valid:reasons.length===0,reasons};
}
