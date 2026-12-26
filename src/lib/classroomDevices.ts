import {uuid} from '@/lib/classroomHost';
export const deviceKinds={display:'TV / interactive display',touch_frame:'USB touch frame',computer:'Windows PC / OPS',camera:'Camera',microphone:'Microphone',speaker:'Speaker',headset:'Headset',network:'Network equipment',other:'Other equipment'} as const;
export type DeviceKind=keyof typeof deviceKinds;
export type Device={id:string;tenant_id:string;asset_tag:string;room_name:string;label:string;kind:DeviceKind;lifecycle:'active'|'maintenance'|'retired';condition:'unchecked'|'working'|'issue';checked_at:string|null;note:string;revision:number};
export function readDevices(value:unknown,tenant:string):Device[]{
 if(!Array.isArray(value)||value.length>501||new Set(value.map(r=>r?.id)).size!==value.length||value.some(r=>!r||!uuid(r.id)||r.tenant_id!==tenant||typeof r.asset_tag!=='string'||typeof r.room_name!=='string'||typeof r.label!=='string'||!Object.prototype.hasOwnProperty.call(deviceKinds,r.kind)||!['active','maintenance','retired'].includes(r.lifecycle)||!['unchecked','working','issue'].includes(r.condition)||typeof r.note!=='string'||!Number.isSafeInteger(r.revision)||r.revision<1||(r.checked_at!==null&&(typeof r.checked_at!=='string'||!Number.isFinite(Date.parse(r.checked_at))))))throw Error('Unverified equipment snapshot');
 return value;
}

// A same-day operator report is a prompt for a rehearsal, never a provider health check.
export function roomChecks(rows:Device[],now:Date,hybrid=true){
 const date=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Karachi',year:'numeric',month:'2-digit',day:'2-digit'});
 const required:DeviceKind[]=hybrid?['computer','display','camera','microphone','speaker','network']:['computer','display'];
 if(rows.length>500||new Set(rows.map(r=>r.tenant_id)).size>1)throw Error('Cannot combine partial or cross-centre inventory');
 return [...new Set(rows.filter(r=>r.lifecycle!=='retired').map(r=>r.room_name))].sort().map(room=>{
  const devices=rows.filter(r=>r.room_name===room&&r.lifecycle!=='retired');
  const missing=required.filter(kind=>!devices.some(r=>r.lifecycle==='active'&&r.kind===kind&&r.condition==='working'&&
    r.checked_at&&Date.parse(r.checked_at)<=now.getTime()&&date.format(new Date(r.checked_at))===date.format(now)));
  return {room,missing,issues:devices.filter(r=>r.condition==='issue').length};
 });
}
