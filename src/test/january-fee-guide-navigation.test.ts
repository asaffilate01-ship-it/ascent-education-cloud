import { describe, expect, it } from 'vitest';
import { feeGuideSearchParams, feeQuote, readFeeGuideSelection } from '@/lib/januaryFees';

describe('January fee guide navigation', () => {
 it('restores a valid shared ACCA selection and catalogue price', () => {
  const selection=readFeeGuideSelection(new URLSearchParams('programme=acca&option=skills&paper=FR&mode=centre&price=1'));
  expect(selection).toEqual({programme:'acca',optionId:'skills',paperCode:'FR',mode:'centre'});
  expect(feeQuote(selection.programme,selection.optionId,selection.mode)?.amount).toBe(27000);
 });
 it('falls back on invalid or mismatched public catalogue IDs', () => {
  expect(readFeeGuideSelection(new URLSearchParams('programme=bad&option=skills&paper=FR&mode=bad'))).toEqual({programme:'tuition',optionId:'pk9',paperCode:'',mode:'online'});
  expect(readFeeGuideSelection(new URLSearchParams('programme=acca&option=knowledge&paper=FR')).paperCode).toBe('');
  expect(readFeeGuideSelection(new URLSearchParams('programme=ielts&option=skills&paper=FR')).optionId).toBe('ielts8');
 });
 it('keeps attribution and does not mutate input or retain an invalid paper', () => {
  const original=new URLSearchParams('programme=acca&option=skills&paper=FR&mode=online&channel=facebook&market=jhelum&utm_source=campaign');
  const selection=readFeeGuideSelection(original);
  const next=feeGuideSearchParams(original,{...selection,optionId:'knowledge',mode:'centre'});
  expect(original.get('paper')).toBe('FR');
  expect(next.has('paper')).toBe(false);
  expect(next.get('channel')).toBe('facebook');
  expect(next.get('market')).toBe('jhelum');
  expect(next.get('utm_source')).toBe('campaign');
  expect(readFeeGuideSelection(next)).toEqual({programme:'acca',optionId:'knowledge',mode:'centre',paperCode:''});
 });
});

it('distinguishes AWS from Azure and Google Cloud without repurposing old fee URLs',()=>{
 expect(feeQuote('technology','aws','online')).toMatchObject({amount:20000,option:{label:'AWS Cloud'}});
 expect(feeQuote('technology','aws','centre')).toMatchObject({amount:22000});
 expect(feeQuote('technology','cloud','online')).toMatchObject({amount:18000,option:{label:'Cloud (Azure / Google Cloud)'}});
 expect(feeQuote('technology','cloud','centre')).toMatchObject({amount:20000});
 expect(readFeeGuideSelection(new URLSearchParams('programme=technology&option=cloud&mode=online')).optionId).toBe('cloud');
});
