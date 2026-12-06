import {describe,it,expect} from 'vitest';
import {readCoachWorkspace,readCoachResult,validTranscript} from './ieltsTranscriptCoach';
const t='00000000-0000-4000-8000-000000000001',a='00000000-0000-4000-8000-000000000002';
const w={tenant_id:t,actor_id:a,role:'student',enabled:true,eligible:true,daily_limit:3,participants:[]};
describe('IELTS independent coach',()=>{
 it('rejects unexpected scope and private participant data',()=>{expect(readCoachWorkspace(w,t,a,'student').eligible).toBe(true);for(const x of [{...w,tenant_id:a},{...w,enabled:false},{...w,daily_limit:6},{...w,participants:[{id:a,name:'Private',approved:true,revision:1}]}])expect(()=>readCoachWorkspace(x,t,a,'student')).toThrow();});
 it('requires anonymised input and exact narrative response',()=>{expect(validTranscript('I studied a new skill and enjoyed the practical activities.')).toBe(true);expect(validTranscript('This text has my email address learner@example.invalid.')).toBe(false);const result={request_id:a,kind:'formative_transcript_feedback',feedback:{organisation:'Clear reason',word_choice:'Use precise verbs',grammar:'Check tense',next_step:'Practise again',practice_question:'Why was it useful?'}};expect(readCoachResult(result,a).grammar).toBe('Check tense');expect(()=>readCoachResult(result,t)).toThrow();expect(()=>readCoachResult({...result,feedback:{...result.feedback,band:9}},a)).toThrow();});
});
