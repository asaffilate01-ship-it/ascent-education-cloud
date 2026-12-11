import type {SupabaseClient} from '@supabase/supabase-js';
import type {EducationDatabase} from './education-types';
import {supabase} from './client';
import type {Reservation,ReservationInput,Submission,Scan,Review,ReviewInput,Withdrawal,WithdrawalInput} from '@/lib/franchiseVault';
type VaultDatabase=Omit<EducationDatabase,'public'>&{public:Omit<EducationDatabase['public'],'Tables'|'Functions'>&{
 Tables:EducationDatabase['public']['Tables']&{
 uni_franchise_documents:{Row:Reservation;Insert:ReservationInput;Update:never;Relationships:[]};
 uni_franchise_document_submissions:{Row:Submission;Insert:Pick<Submission,'tenant_id'|'plan_id'|'document_id'>;Update:never;Relationships:[]};
 uni_franchise_document_scans:{Row:Scan;Insert:never;Update:never;Relationships:[]};
 uni_franchise_document_reviews:{Row:Review;Insert:ReviewInput;Update:never;Relationships:[]};
 uni_franchise_document_withdrawals:{Row:Withdrawal;Insert:WithdrawalInput;Update:never;Relationships:[]};
 };
 Functions:EducationDatabase['public']['Functions']&{get_uni_franchise_document_gate:{Args:{p_tenant:string};Returns:boolean}};
}};
export const vaultClient=supabase as unknown as SupabaseClient<VaultDatabase>;
