import type { SupabaseClient } from '@supabase/supabase-js';
import type { EducationDatabase } from './education-types';
import { supabase } from './client';
/** Handwritten planning contract pending isolated migration replay/type generation. */
export type FranchisePlanInput = {
  tenant_id: string; revision: number; city: string; jurisdiction: 'Pakistan'|'AJK';
  package: 'express'|'standard'|'regional_academy'; operator_name: string;
  property_model: 'hq_head_lease'|'authorised_local_entity'|'tripartite';
  head_start: string|null; head_end: string|null; sub_start: string|null; sub_end: string|null;
  legal_ref: string; landlord_ref: string; compliance_ref: string;
  rent_minor: number; deposit_minor: number; setup_minor: number; centre_gross_minor: number;
  consultancy_minor: number; refunds_minor: number; taxes_minor: number; pass_through_minor: number;
  online_referrals_minor: number; staff_minor: number; lecturer_minor: number; hr_minor: number; other_minor: number;
  review_status: 'draft'|'needs_legal_review'|'ready_for_review';
};
export type FranchisePlan = FranchisePlanInput & { id: string; created_at: string; created_by: string };
type FranchiseDatabase = Omit<EducationDatabase,'public'> & { public: Omit<EducationDatabase['public'],'Tables'> & {
  Tables: EducationDatabase['public']['Tables'] & { uni_franchise_plans: { Row: FranchisePlan; Insert: FranchisePlanInput; Update: never; Relationships: [] } };
} };
export const franchiseClient = supabase as unknown as SupabaseClient<FranchiseDatabase>;
