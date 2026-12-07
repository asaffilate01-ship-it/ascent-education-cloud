import {describe,it,expect} from 'vitest';
import {boundedPdfText,searchPdfEvidence,PDF_SEARCH_PAGE_LIMIT} from '@/lib/assessment/pdfEvidenceSearch';
const source=(pages:number,get:(n:number)=>unknown[])=>({numPages:pages,getPage:async(n:number)=>({getTextContent:async()=>({items:get(n)})})});
describe('bounded PDF document search',()=>{
 it('finds literal words across extracted line endings and reports unreadable pages',async()=>{
  const r=await searchPdfEvidence(source(3,n=>n===2?[{str:'Methods [A]',hasEOL:true},{str:'compare costs'}]:n===3?[]:[{str:'Other text'}]),'methods [a] compare',new AbortController().signal);
  expect(r.matches.map(x=>x.page)).toEqual([2]);expect(r.unreadable).toBe(1);expect(r.scanned).toBe(3);
 });
 it('limits text and page counts, not pretending all pages were scanned',async()=>{
  expect(boundedPdfText([{str:'abcdef'}],3)).toEqual({text:'abc',truncated:true});
  const r=await searchPdfEvidence(source(PDF_SEARCH_PAGE_LIMIT+1,()=>[{str:'example'}]),'example',new AbortController().signal);
  expect(r.scanned).toBe(PDF_SEARCH_PAGE_LIMIT);expect(r.limited).toBe(true);
 });
 it('aborts without returning stale results',async()=>{
  const controller=new AbortController();controller.abort();
  await expect(searchPdfEvidence(source(1,()=>[{str:'private'}]),'private',controller.signal)).rejects.toThrow('cancelled');
 });
});
