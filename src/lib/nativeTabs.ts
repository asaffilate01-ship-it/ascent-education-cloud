import {BookOpen, CalendarDays, ClipboardCheck, CreditCard, Grid2X2, Home, MessageSquare, Users, Video, type LucideIcon} from 'lucide-react';
import type {UserRole} from '@/types/platform';

type Tab = {label:string;path:string;icon:LucideIcon};
const more={label:'More',path:'/workspace',icon:Grid2X2};
const inbox={label:'Inbox',path:'/messaging',icon:MessageSquare};
const menus:Partial<Record<UserRole,Tab[]>>={
 student:[
  {label:'Today',path:'/student',icon:Home},
  {label:'Learn',path:'/student/courses',icon:BookOpen},
  {label:'Live',path:'/student/classroom',icon:Video},inbox,
  {...more,label:'Me'},
 ],
 lecturer:[
  {label:'Today',path:'/lecturer',icon:Home},
  {label:'Classes',path:'/lecturer/classroom',icon:Video},
  {label:'Marking',path:'/lecturer/marking',icon:ClipboardCheck},inbox,more,
 ],
 parent_guardian:[
  {label:'Family',path:'/parent',icon:Users},
  {label:'Schedule',path:'/parent/schedule',icon:CalendarDays},
  {label:'Learning',path:'/parent/learning',icon:BookOpen},
  {label:'Inbox',path:'/parent/messages',icon:MessageSquare},more,
 ],
 centre_director:[
  {label:'Today',path:'/director',icon:Home},
  {label:'Schedule',path:'/director/schedule',icon:CalendarDays},
  {label:'Intake',path:'/director/admissions',icon:Users},
  {label:'Finance',path:'/director/finance',icon:CreditCard},more,
 ],
};
export function nativeTabs(role:UserRole,regular:Tab[]){
 return menus[role]??regular;
}
export function nativeSection(role:UserRole,path:string){
 if(role==='student'){
  if(['/student/lesson-archive','/student/timeline','/student/attendance','/classroom/studio','/classroom/whiteboard','/classroom/teaching','/classroom/discussion'].includes(path))return '/student/classroom';
  if(['/student/assignments','/student/quizzes','/student/grades','/student/gradebook','/student/appeals'].includes(path))return '/student/courses';
 }
 return undefined;
}
