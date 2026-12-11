import type {SupabaseClient} from '@supabase/supabase-js';
import type {EducationDatabase} from './education-types';
import {supabase} from './client';
import type {CampaignDraft,CampaignInput,CampaignReview,CampaignReviewInput} from '@/lib/campaignDrafts';
type CampaignDatabase=Omit<EducationDatabase,'public'>&{public:Omit<EducationDatabase['public'],'Tables'>&{Tables:EducationDatabase['public']['Tables']&{
 uni_campaign_drafts:{Row:CampaignDraft;Insert:CampaignInput;Update:never;Relationships:[]};
 uni_campaign_reviews:{Row:CampaignReview;Insert:CampaignReviewInput;Update:never;Relationships:[]};
}}};
export const campaignClient=supabase as unknown as SupabaseClient<CampaignDatabase>;
