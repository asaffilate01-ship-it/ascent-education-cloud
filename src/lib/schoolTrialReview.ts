import { parseZonedAcademicTimestamp } from '@/lib/academicTime';
import { routes } from '@/lib/schoolPlanner';

const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
export const trialId = (value: unknown): value is string =>
  typeof value === 'string' && uuid.test(value);
const text = (value: unknown, max: number): value is string =>
  typeof value === 'string' && value.trim().length > 0 && value.length <= max;
const time = (value: unknown): value is string =>
  typeof value === 'string' && parseZonedAcademicTimestamp(value) !== null;
const route = (value: unknown): value is string => routes.some(r => r.slug === value);
const delivery = (value: unknown): value is string => value === 'online' || value === 'centre';
const capacity = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 20;
function objects(value: unknown, limit: number): value is Record<string, unknown>[] {
  return Array.isArray(value) && value.length <= limit &&
    value.every(x => x !== null && typeof x === 'object' && !Array.isArray(x));
}
export type TrialLearner = {id: string; label: string};
export type TrialSlot = {id: string; starts: string; tutor: string; bio: string; available: number};
export type TrialEntry = {id: string; starts: string; tutor: string; track: string; delivery: string};
export type StaffTrial = TrialEntry & {published: boolean; available: number};
export function validTrialLearners(value: unknown): value is TrialLearner[] {
  return objects(value,100) && new Set(value.map(x=>x.id)).size===value.length &&
    value.every(x=>trialId(x.id)&&text(x.label,200));
}
export function validTrialSlots(value: unknown): value is TrialSlot[] {
  return objects(value,100) && new Set(value.map(x=>x.id)).size===value.length &&
    value.every(x=>trialId(x.id)&&time(x.starts)&&text(x.tutor,70)&&text(x.bio,220)&&capacity(x.available));
}
export function validTrialAgenda(value: unknown): value is TrialEntry[] {
  return objects(value,100) && new Set(value.map(x=>x.id)).size===value.length &&
    value.every(x=>trialId(x.id)&&time(x.starts)&&text(x.tutor,70)&&route(x.track)&&delivery(x.delivery));
}
export function validStaffTrials(value: unknown): value is StaffTrial[] {
  return validTrialAgenda(value) && value.every(x=>{
    const s=x as StaffTrial;
    return typeof s.published==='boolean'&&capacity(s.available);
  });
}
export function validTrialRegister(value: unknown): value is {learner_id:string; learner_name:string}[] {
  return objects(value,20)&&new Set(value.map(x=>x.learner_id)).size===value.length&&
    value.every(x=>trialId(x.learner_id)&&text(x.learner_name,200));
}
export const formatTrialTime = (starts: string, zone = 'Asia/Karachi') =>
  new Intl.DateTimeFormat('en-GB',{dateStyle:'medium',timeStyle:'short',timeZone:zone}).format(new Date(starts));
