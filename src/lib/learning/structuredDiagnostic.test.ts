import {describe,expect,it} from 'vitest';
import {emptyStructuredDiagnostic,formatStructuredDiagnostic,isCompleteStructuredDiagnostic,parseStructuredDiagnostic} from './structuredDiagnostic';

describe('structured learner diagnostic evidence',()=>{
  it('round-trips multiline evidence without losing spacing or content',()=>{
    const value={taskPresented:'Solve 2/4 = ?/8\nShow each step.',learnerResponse:'The learner wrote 4/8 and explained the denominator.',supportUsed:'One visual fraction strip was offered.',observedMisconception:'Initially multiplied the numerator by three.',nextTeachingStep:'Practise equivalent fractions with a number line.'};
    expect(parseStructuredDiagnostic(formatStructuredDiagnostic(value))).toEqual(value);
    expect(isCompleteStructuredDiagnostic(formatStructuredDiagnostic(value))).toBe(true);
  });
  it('requires an actual task and learner response for new structured records',()=>{
    expect(isCompleteStructuredDiagnostic(formatStructuredDiagnostic({...emptyStructuredDiagnostic(),taskPresented:'Explain the example.'}))).toBe(false);
    expect(isCompleteStructuredDiagnostic(formatStructuredDiagnostic({...emptyStructuredDiagnostic(),taskPresented:'Explain the example.',learnerResponse:'The learner explained it.'}))).toBe(true);
  });
  it('preserves legacy free-text evidence when it is opened in the structured editor',()=>{
    const legacy='Learner solved the first two examples independently.';
    expect(parseStructuredDiagnostic(legacy)).toEqual({...emptyStructuredDiagnostic(),learnerResponse:legacy});
    expect(isCompleteStructuredDiagnostic(legacy)).toBe(true);
  });
  it('returns an empty draft for an empty editor and enforces the stored size limit',()=>{
    expect(formatStructuredDiagnostic(emptyStructuredDiagnostic())).toBe('');
    const long=formatStructuredDiagnostic({...emptyStructuredDiagnostic(),taskPresented:'x'.repeat(4001),learnerResponse:'Observed response.'});
    expect(isCompleteStructuredDiagnostic(long)).toBe(false);
  });
});
