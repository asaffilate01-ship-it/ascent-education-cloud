import {januaryPackLessons,januaryTargets} from './januaryTeachingPack';
import {januaryWorksheets} from './januaryWorksheets';
import {januaryPresentations} from './januaryPresentations';
import {classroomDeliveryGuides} from './classroomDeliveryGuides';
import {communityPrompts} from './communityPrompts';
import {januaryScenarios} from './januaryScenarios';
import {starterAreas,type StarterArea} from './courseStarters';
export const preparationKinds=[
 {id:'worksheet',label:'Companion worksheet'},
 {id:'presentation',label:'Teaching presentation'},
 {id:'delivery',label:'Tutor delivery guide'},
 {id:'discussion',label:'Discussion activity'},
 {id:'scenario',label:'Interactive scenario'},
] as const;
export type PreparationKind=typeof preparationKinds[number]['id'];
export type PreparationRow={id:string;title:string;area:StarterArea;week:number;moduleHint:string;scope:string;resources:Record<PreparationKind,boolean>};
type Ref={lessonId:string};
/** Source library inventory only, independent of any tenant, actual module or
 * academic approval. Reject duplicate, orphan and incomplete target mappings. */
export function buildPreparationCoverage(
 lessons:readonly {id:string;title:string;area:StarterArea}[],
 targets:readonly {id:string;week:number;moduleHint:string;scope:string}[],
 resources:Record<PreparationKind,readonly Ref[]>,
):PreparationRow[]{
 const ids=new Set<string>();
 for(const l of lessons){if(!l.id||!l.title.trim()||ids.has(l.id)||!starterAreas.some(a=>a.id===l.area))throw Error('Invalid starter reference');ids.add(l.id);}
 const byTarget=new Map<string,typeof targets[number]>();
 for(const t of targets){if(!ids.has(t.id)||byTarget.has(t.id)||!Number.isInteger(t.week)||t.week<1||t.week>8||!t.moduleHint.trim()||!t.scope.trim())throw Error('Invalid target mapping');byTarget.set(t.id,t);}
 if(byTarget.size!==ids.size)throw Error('Incomplete target mapping');
 const sets={} as Record<PreparationKind,Set<string>>;
 for(const k of preparationKinds){
  const refs=new Set<string>();
  for(const r of resources[k.id]){if(!ids.has(r.lessonId)||refs.has(r.lessonId))throw Error('Invalid resource reference');refs.add(r.lessonId);}
  sets[k.id]=refs;
 }
 return lessons.map(l=>{const t=byTarget.get(l.id)!;return {id:l.id,title:l.title,area:l.area,week:t.week,moduleHint:t.moduleHint,scope:t.scope,resources:Object.fromEntries(preparationKinds.map(k=>[k.id,sets[k.id].has(l.id)])) as Record<PreparationKind,boolean>};});
}
export const januaryPreparationRows=()=>buildPreparationCoverage(januaryPackLessons,januaryTargets,{
 worksheet:januaryWorksheets,presentation:januaryPresentations,delivery:classroomDeliveryGuides,discussion:communityPrompts,scenario:januaryScenarios,
});
export function preparationTotals(rows:readonly PreparationRow[]){
 return Object.fromEntries(preparationKinds.map(k=>[k.id,rows.filter(row=>row.resources[k.id]).length])) as Record<PreparationKind,number>;
}

export type PreparationTrack='all'|'academic'|'general';
/** Distinct source-only pathways. The 21 shared drafts can be used in either
 * track, but the three track-specific drafts never count toward the other. */
export function preparationTrackRows(rows:readonly PreparationRow[],track:PreparationTrack){
 if(track==='all')return [...rows];
 if(track!=='academic'&&track!=='general')throw Error('Unknown preparation track');
 return rows.filter(row=>row.area==='ielts'&&(row.scope==='both'||row.scope===track));
}
export function preparationWeekOutline(rows:readonly PreparationRow[]){
 return Array.from({length:8},(_,i)=>{
  const week=i+1,items=rows.filter(row=>row.week===week);
  return {week,items,complete:items.filter(row=>preparationKinds.every(k=>row.resources[k.id])).length};
 });
}
export function preparationOutlineText(rows:readonly PreparationRow[],area:string,track:PreparationTrack){
 const label=area==='all'?'All study areas':starterAreas.find(a=>a.id===area)?.label;
 if(!label||!['all','academic','general'].includes(track)||track!=='all'&&area!=='ielts')throw Error('Unknown preparation selection');
 const lines=['UNIPATHWAY — ORIGINAL RESOURCE PREPARATION OUTLINE','Study area: '+label,'IELTS track: '+(track==='academic'?'Academic':track==='general'?'General Training':'Combined / not selected'),'Source drafts only. Not a timetable, course approval, secure assessment or live learner record. Verify actual module, syllabus, learner level, rights and tutor review before distribution.','Selected lesson references: '+rows.length,''];
 for(const week of preparationWeekOutline(rows)){
  if(!week.items.length)continue;
  lines.push('PROPOSED WEEK '+week.week);
  for(const row of week.items){
   lines.push(row.title+' ('+row.id+')','Proposed module: '+row.moduleHint+' · scope: '+row.scope);
   for(const kind of preparationKinds)lines.push('  '+kind.label+': '+(row.resources[kind.id]?'Draft available':'Not authored'));
   lines.push('  Tutor review: pending independent confirmation','');
  }
 }
 return lines.join('\n');
}
