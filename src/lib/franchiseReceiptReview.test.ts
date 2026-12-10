import {describe,it,expect} from 'vitest';
import {parseFranchiseReceiptReview} from './franchiseReceiptReview';
const month='2026-11-01';
const sample={version:'uni-franchise-receipt-review-v1',month,currency:'PKR',timezone:'Asia/Karachi',matched_tuition_count:2,matched_tuition_minor:'5000050',review_count:1,other_type_count:1,test_count:3};
describe('franchise Stripe evidence response',()=>{
 it('accepts only scoped, typed aggregate evidence',()=>{
  expect(parseFranchiseReceiptReview(sample,month)).toEqual({month,matchedCount:2,matchedMinor:5000050,reviewCount:1,otherTypeCount:1,testCount:3});
  expect(parseFranchiseReceiptReview({...sample,matched_tuition_count:0,matched_tuition_minor:'0'},month)?.matchedMinor).toBe(0);
 });
 it('rejects foreign period, currency, excess amounts, negative counts, and identifying fields',()=>{
  for(const bad of [{...sample,month:'2026-10-01'},{...sample,currency:'GBP'},{...sample,student_id:'private'},{...sample,review_count:-1},{...sample,matched_tuition_minor:'9007199254740992'},{...sample,matched_tuition_minor:'-2'},{...sample,matched_tuition_minor:50},{...sample,matched_tuition_count:0},{...sample,matched_tuition_count:3,matched_tuition_minor:'2'}])expect(parseFranchiseReceiptReview(bad,month)).toBeNull();
 });
});
