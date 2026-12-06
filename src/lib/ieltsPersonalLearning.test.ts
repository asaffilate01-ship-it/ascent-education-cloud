import {describe,it,expect} from 'vitest';
import {blankDiagnostic,diagnosticIssue,diagnosticReadingResult,readingDiagnostic,formatDiagnostic,diagnosticGoalsFromRecord,confirmedFeedback,feedbackReport} from './ieltsPersonalLearning';
describe('private IELTS diagnostics and feedback',()=>{
 it('keeps goals separate from scores and rejects blank and malformed submissions',()=>{
  const d=blankDiagnostic();expect(diagnosticIssue('academic',d)).toBeTruthy();
  d.goals.listening={target:'7.5',confidence:'support'};
  d.goals.speaking={target:'6.5',confidence:'practising'};
  const result=formatDiagnostic('academic',d);
  expect(result).toContain('Listening: target 7.5; Needs support');
  expect(result).toContain('learner-declared goals');
  expect(diagnosticGoalsFromRecord(result,'academic')).toEqual(d.goals);
  expect(diagnosticGoalsFromRecord(result,'general')).toBeNull();
  d.goals.reading.target='9.5';expect(()=>formatDiagnostic('academic',d)).toThrow();
 });
 it('uses distinct reading passages and never turns a partial mini-task into a band',()=>{
  const d=blankDiagnostic(),qs=readingDiagnostic('general').questions;
  d.answers[qs[0].id]=qs[0].correct;d.answers[qs[1].id]=qs[1].options[0];
  expect(diagnosticReadingResult('general',d.answers)).toEqual({attempted:2,correct:1,total:3});
  expect(formatDiagnostic('general',d)).toContain('Not an IELTS raw score');
  expect(readingDiagnostic('academic').passage).not.toBe(readingDiagnostic('general').passage);
 });
 it('exports only confirmed same-track feedback and never a speaking band or raw submission',()=>{
  const row={id:'one',track:'academic' as const,unit_week:4,skill:'writing',teacher_feedback:'Use a clearer overview.',teacher_band:6.5,reviewed_at:'2026-12-06T12:00:00Z'};
  const rows=[row,{...row,id:'two',track:'general' as const,teacher_feedback:'PRIVATE GENERAL'},{...row,id:'three',reviewed_at:null,teacher_feedback:'UNREVIEWED'},{...row,id:'four',skill:'speaking',teacher_band:9,teacher_feedback:'Practise pauses.'}];
  expect(confirmedFeedback(rows,'academic')).toHaveLength(2);
  const report=feedbackReport(rows,'academic',7,'2026-12-06T13:00:00Z');
  expect(report).toContain('6.5 (not official)');expect(report).toContain('Practise pauses.');
  expect(report).not.toContain('9.0');expect(report).not.toContain('PRIVATE GENERAL');expect(report).not.toContain('UNREVIEWED');
 });
});
