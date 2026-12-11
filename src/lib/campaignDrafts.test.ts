import {describe,it,expect,afterEach,vi} from 'vitest';
import {campaignDraftsEnabled,campaignExport,verifyCampaignHistory,validCampaign,type CampaignDraft,type CampaignReview} from './campaignDrafts';
const id=(n:number)=>'ca000000-0000-4000-8000-'+String(n).padStart(12,'0');
const tenant=id(1),draft:CampaignDraft={id:id(2),tenant_id:tenant,campaign_id:id(3),revision:1,name:'Open day',subject:'Join our open day',body:'Explore approved programmes.',audience:'prospective_opt_in',consent_ref:'review-ref',created_by:id(4),created_at:'2026-12-10T10:00:00Z'};
const review:CampaignReview={id:id(5),tenant_id:tenant,campaign_id:draft.campaign_id,draft_id:draft.id,decision:'accepted_for_planning',review_ref:'director-ref',reviewed_by:id(6),reviewed_at:'2026-12-10T11:00:00Z'};
afterEach(()=>vi.unstubAllEnvs());
describe('campaign draft governance',()=>{
 it('requires both explicit switches and never authorises dispatch',()=>{
  vi.stubEnv('VITE_UNIPATHWAY_CAMPAIGN_DRAFTS_ENABLED','true');vi.stubEnv('VITE_UNIPATHWAY_INSTITUTIONAL_AUTH_ENABLED','false');expect(campaignDraftsEnabled()).toBe(false);
  vi.stubEnv('VITE_UNIPATHWAY_INSTITUTIONAL_AUTH_ENABLED','true');expect(campaignDraftsEnabled()).toBe(true);
  vi.stubEnv('VITE_UNIPATHWAY_CAMPAIGN_DRAFTS_ENABLED','TRUE');expect(campaignDraftsEnabled()).toBe(false);
 });
 it('requires an opt-in audience definition and opaque evidence for persistence; exports clearly draft-only',()=>{
  expect(validCampaign(draft)).toBe(true);
  for(const bad of [{...draft,audience:'all_students'},{...draft,subject:'Injected\r\nTo: other@example.test'},{...draft,body:''},{...draft,consent_ref:'person@example.test'}])expect(validCampaign(bad)).toBe(false);
  expect(validCampaign({...draft,consent_ref:''},false)).toBe(true);
  expect(campaignExport(draft)).toContain('NOT APPROVED FOR DISPATCH');
  expect(campaignExport(draft)).not.toContain(draft.consent_ref);
 });
 it('retains historical reviews but never carries them over to a new revision',()=>{
  const latest={...draft,id:id(7),revision:2,subject:'Updated'};
  const h=verifyCampaignHistory([latest,draft],[review],tenant);
  expect(h.latest).toEqual([latest]);expect(h.reviews.has(latest.id)).toBe(false);expect(h.reviews.get(draft.id)).toEqual(review);
 });
 it('rejects missing versions, foreign scope, duplicate reviews and self-review',()=>{
  for(const rows of [[{...draft,tenant_id:id(99)}],[draft,draft],[{...draft,revision:2}]])expect(()=>verifyCampaignHistory(rows,[],tenant)).toThrow();
  for(const rows of [[{...review,reviewed_by:draft.created_by}],[{...review,draft_id:id(99)}],[review,review],[{...review,decision:['accepted_for_planning']}]])expect(()=>verifyCampaignHistory([draft],rows,tenant)).toThrow();
 });
});
