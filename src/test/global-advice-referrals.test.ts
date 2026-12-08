import {describe,it,expect} from 'vitest';
import {internationalAdvicePrefill,internationalAdviceUrl} from '@/lib/internationalAdvice';
import {officialVisaPortals,postStudyDestinations,visaInformationTopics} from '@/components/public/GlobalVisaGuidance';
describe('Global advice and referral routes',()=>{
 it('prefills only approved enquiry categories without personal or eligibility claims',()=>{
  for(const id of ['student-visa','post-study','work-visa','family-visa','visit-visa'] as const){
   const url=new URL(internationalAdviceUrl(id),'https://unipathway.pk');
   expect(url.pathname).toBe('/contact');
   expect(url.hash).toBe('#contact-form');
   const prefill=internationalAdvicePrefill(url.searchParams);
   expect(prefill?.message).toMatch(/information|referral/i);
  }
  expect(internationalAdvicePrefill(new URLSearchParams({advice:'unknown'}))).toBeNull();
 });
 it('provides distinct official HTTPS research destinations and scoped topics',()=>{
  expect(new Set(visaInformationTopics.map(t=>t.id)).size).toBe(5);
  for(const entry of [...officialVisaPortals,...postStudyDestinations])expect(new URL(entry.url).protocol).toBe('https:');
 });
});
