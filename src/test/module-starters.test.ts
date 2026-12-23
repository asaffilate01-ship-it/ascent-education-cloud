import {it,expect} from 'vitest';
import {moduleStarters,starterFor} from '@/lib/learning/moduleStarters';
import {lessonPreparationMarker} from '@/lib/learning/sharedTeachingObjectives';

it('proposes separate review slots for each empty active module',()=>{
 expect(moduleStarters).toHaveLength(28);
 expect(new Set(moduleStarters.map(p=>p.slot)).size).toBe(28);
 expect(new Set(moduleStarters.map(p=>p.body)).size).toBe(28);
 for(const p of moduleStarters){
  expect(starterFor(p.code,p.module)).toBe(p);
  expect(p.body).toContain(lessonPreparationMarker);
  expect(p.body).toContain('Guided practice');
  expect(p.slot).not.toContain('18:00');
 }
 expect(starterFor('UP-L4-BUS','Academic Writing and Research Skills')).toBeUndefined();
 expect(starterFor('draft','Business Environment')).toBeUndefined();
});
