import type { SupabaseClient } from '@supabase/supabase-js';
import type { EducationDatabase } from './education-types';
import type { Json } from './types';
import type { ServiceRequest, ServiceReview, ServiceRequestInput, ServiceReviewInput } from '@/lib/franchiseServices';
import type {Acceptance,AcceptanceInput,Delivery,DeliveryInput,DeliveryReview,DeliveryReviewInput} from '@/lib/franchiseDelivery';
import { supabase } from './client';
import type { FranchiseCheck } from '@/lib/franchiseOperations';
import type { MonthlyAmounts, CommercialKind, CommercialBasis } from '@/lib/franchiseCommercial';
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
export type FranchiseEvidenceInput = { tenant_id:string; plan_id:string; check_key:FranchiseCheck; evidence_ref:string; valid_until:string };
export type FranchiseEvidence = FranchiseEvidenceInput & { id:string; created_by:string; created_at:string };
export type FranchiseReviewInput = { tenant_id:string; plan_id:string; submission_id:string; decision:'accepted_for_planning'|'changes_requested'; review_ref:string };
export type FranchiseReview = FranchiseReviewInput & { id:string; reviewed_by:string; reviewed_at:string };
export type MonthlyReturnInput = MonthlyAmounts & {tenant_id:string;plan_id:string;month_start:string;revision:number;evidence_ref:string};
export type MonthlyReturn = MonthlyReturnInput & {id:string;physical_eligible_minor:number;online_eligible_minor:number;royalty_minor:number;agent_minor:number;created_by:string;created_at:string};
export type ReturnReviewInput = {tenant_id:string;plan_id:string;return_id:string;decision:'accepted_for_review'|'changes_requested';review_ref:string};
export type ReturnReview=ReturnReviewInput & {id:string;reviewed_by:string;reviewed_at:string};
export type CommercialRecordInput={tenant_id:string;plan_id:string;record_kind:CommercialKind;record_ref:string;version:number;starts_on:string|null;ends_on:string|null;amount_minor:number;basis:CommercialBasis};
export type CommercialRecord=CommercialRecordInput & {id:string;created_by:string;created_at:string};
type FranchiseDatabase = Omit<EducationDatabase,'public'> & { public: Omit<EducationDatabase['public'],'Tables'|'Functions'> & {
  Functions: EducationDatabase['public']['Functions'] & { get_uni_franchise_receipt_review:{Args:{p_tenant:string;p_month:string};Returns:Json}; get_uni_franchise_service_programmes:{Args:{p_tenant:string;p_plan:string};Returns:Json}; submit_uni_franchise_service_request:{Args:ServiceRequestInput;Returns:Json}; review_uni_franchise_service_request:{Args:ServiceReviewInput;Returns:Json} };
  Tables: EducationDatabase['public']['Tables'] & { uni_franchise_plans: { Row: FranchisePlan; Insert: FranchisePlanInput; Update: never; Relationships: [] }; uni_franchise_evidence:{Row:FranchiseEvidence;Insert:FranchiseEvidenceInput;Update:never;Relationships:[]}; uni_franchise_reviews:{Row:FranchiseReview;Insert:FranchiseReviewInput;Update:never;Relationships:[]}; uni_franchise_monthly_returns:{Row:MonthlyReturn;Insert:MonthlyReturnInput;Update:never;Relationships:[]}; uni_franchise_return_reviews:{Row:ReturnReview;Insert:ReturnReviewInput;Update:never;Relationships:[]}; uni_franchise_commercial_records:{Row:CommercialRecord;Insert:CommercialRecordInput;Update:never;Relationships:[]}; uni_franchise_service_requests:{Row:ServiceRequest;Insert:never;Update:never;Relationships:[]}; uni_franchise_service_reviews:{Row:ServiceReview;Insert:never;Update:never;Relationships:[]}; uni_franchise_service_acceptances:{Row:Acceptance;Insert:AcceptanceInput;Update:never;Relationships:[]}; uni_franchise_service_deliveries:{Row:Delivery;Insert:DeliveryInput;Update:never;Relationships:[]}; uni_franchise_delivery_reviews:{Row:DeliveryReview;Insert:DeliveryReviewInput;Update:never;Relationships:[]} };
} };
export const franchiseClient = supabase as unknown as SupabaseClient<FranchiseDatabase>;
