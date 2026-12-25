export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.17"
  }
  public: {
    Tables: {
      academic_events: {
        Row: {
          all_day: boolean
          color: string | null
          created_at: string
          created_by: string | null
          description: string | null
          end_date: string | null
          event_type: string
          id: string
          location: string | null
          start_date: string
          tenant_id: string
          title: string
          updated_at: string
          visible_to: string[] | null
        }
        ComputedFields: never
        Insert: {
          all_day?: boolean
          color?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          end_date?: string | null
          event_type?: string
          id?: string
          location?: string | null
          start_date: string
          tenant_id: string
          title: string
          updated_at?: string
          visible_to?: string[] | null
        }
        Update: {
          all_day?: boolean
          color?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          end_date?: string | null
          event_type?: string
          id?: string
          location?: string | null
          start_date?: string
          tenant_id?: string
          title?: string
          updated_at?: string
          visible_to?: string[] | null
        }
        Relationships: [
          {
            foreignKeyName: "academic_events_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "academic_events_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      academic_progression_audit: {
        Row: {
          changed_by: string | null
          created_at: string
          evidence_id: string
          id: string
          new_status: string | null
          old_status: string | null
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          changed_by?: string | null
          created_at?: string
          evidence_id: string
          id?: string
          new_status?: string | null
          old_status?: string | null
          tenant_id: string
        }
        Update: {
          changed_by?: string | null
          created_at?: string
          evidence_id?: string
          id?: string
          new_status?: string | null
          old_status?: string | null
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "academic_progression_audit_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "academic_progression_audit_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      academic_progression_evidence: {
        Row: {
          awarding_body: string
          created_at: string
          destination_country: string
          destination_institution: string
          destination_programme: string
          english_requirements: string | null
          entry_stage: string | null
          grade_requirements: string | null
          id: string
          qualification_level: string
          qualification_name: string
          recheck_due: string | null
          review_status: string
          reviewed_at: string | null
          reviewed_by: string | null
          source_kind: string
          source_url: string | null
          student_visible: boolean
          tenant_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          awarding_body: string
          created_at?: string
          destination_country: string
          destination_institution: string
          destination_programme: string
          english_requirements?: string | null
          entry_stage?: string | null
          grade_requirements?: string | null
          id?: string
          qualification_level: string
          qualification_name: string
          recheck_due?: string | null
          review_status?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          source_kind?: string
          source_url?: string | null
          student_visible?: boolean
          tenant_id: string
          updated_at?: string
        }
        Update: {
          awarding_body?: string
          created_at?: string
          destination_country?: string
          destination_institution?: string
          destination_programme?: string
          english_requirements?: string | null
          entry_stage?: string | null
          grade_requirements?: string | null
          id?: string
          qualification_level?: string
          qualification_name?: string
          recheck_due?: string | null
          review_status?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          source_kind?: string
          source_url?: string | null
          student_visible?: boolean
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "academic_progression_evidence_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "academic_progression_evidence_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      accreditation_bodies: {
        Row: {
          country: string | null
          created_at: string
          description: string | null
          id: string
          is_active: boolean
          logo_url: string | null
          name: string
          short_name: string
          tenant_id: string | null
          website_url: string | null
        }
        ComputedFields: never
        Insert: {
          country?: string | null
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          logo_url?: string | null
          name: string
          short_name: string
          tenant_id?: string | null
          website_url?: string | null
        }
        Update: {
          country?: string | null
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          logo_url?: string | null
          name?: string
          short_name?: string
          tenant_id?: string | null
          website_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "accreditation_bodies_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "accreditation_bodies_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      action_items: {
        Row: {
          action_type: string
          action_url: string | null
          completed_at: string | null
          created_at: string
          description: string | null
          due_at: string | null
          id: string
          priority: string
          source_id: string | null
          source_type: string | null
          status: string
          tenant_id: string
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          action_type: string
          action_url?: string | null
          completed_at?: string | null
          created_at?: string
          description?: string | null
          due_at?: string | null
          id?: string
          priority?: string
          source_id?: string | null
          source_type?: string | null
          status?: string
          tenant_id: string
          title: string
          user_id: string
        }
        Update: {
          action_type?: string
          action_url?: string | null
          completed_at?: string | null
          created_at?: string
          description?: string | null
          due_at?: string | null
          id?: string
          priority?: string
          source_id?: string | null
          source_type?: string | null
          status?: string
          tenant_id?: string
          title?: string
          user_id?: string
        }
        Relationships: []
      }
      activity_hubs: {
        Row: {
          active: boolean
          activity_id: string
          capacity: number | null
          city: string
          coordinator_user_id: string | null
          id: string
          province: string | null
          tenant_id: string
          venue: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          activity_id: string
          capacity?: number | null
          city: string
          coordinator_user_id?: string | null
          id?: string
          province?: string | null
          tenant_id: string
          venue?: string | null
        }
        Update: {
          active?: boolean
          activity_id?: string
          capacity?: number | null
          city?: string
          coordinator_user_id?: string | null
          id?: string
          province?: string | null
          tenant_id?: string
          venue?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "activity_hubs_tenant_id_activity_id_fkey"
            columns: ["tenant_id", "activity_id"]
            isOneToOne: false
            referencedRelation: "student_life_activities"
            referencedColumns: ["tenant_id", "id"]
          },
          {
            foreignKeyName: "activity_hubs_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "activity_hubs_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_assessment_drafts: {
        Row: {
          confidence: number | null
          created_at: string
          criteria_results: NonNullable<Json>
          id: string
          integrity_flags: NonNullable<Json>
          model_name: string
          model_provider: string | null
          prompt_version: string
          rubric_version: string
          specification_version: string
          submission_attempt_id: string
          suggested_grade: number | null
          suggested_outcome: string | null
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          confidence?: number | null
          created_at?: string
          criteria_results?: NonNullable<Json>
          id?: string
          integrity_flags?: NonNullable<Json>
          model_name: string
          model_provider?: string | null
          prompt_version: string
          rubric_version: string
          specification_version: string
          submission_attempt_id: string
          suggested_grade?: number | null
          suggested_outcome?: string | null
          tenant_id: string
        }
        Update: {
          confidence?: number | null
          created_at?: string
          criteria_results?: NonNullable<Json>
          id?: string
          integrity_flags?: NonNullable<Json>
          model_name?: string
          model_provider?: string | null
          prompt_version?: string
          rubric_version?: string
          specification_version?: string
          submission_attempt_id?: string
          suggested_grade?: number | null
          suggested_outcome?: string | null
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_assessment_drafts_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_assessment_drafts_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_assessment_drafts_tenant_id_submission_attempt_id_fkey"
            columns: ["tenant_id", "submission_attempt_id"]
            isOneToOne: false
            referencedRelation: "submission_attempts"
            referencedColumns: ["tenant_id", "id"]
          },
        ]
      }
      applications: {
        Row: {
          agent_id: string | null
          counsellor: string | null
          created_at: string
          destination: string | null
          document_checklist: Json | null
          email: string
          id: string
          intake: string | null
          level: string | null
          notes: string | null
          phone: string | null
          programme_id: string | null
          programme_name: string | null
          source: string | null
          stage: Database["public"]["Enums"]["application_stage"]
          student_name: string
          study_level: string | null
          tenant_id: string | null
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          agent_id?: string | null
          counsellor?: string | null
          created_at?: string
          destination?: string | null
          document_checklist?: Json | null
          email: string
          id?: string
          intake?: string | null
          level?: string | null
          notes?: string | null
          phone?: string | null
          programme_id?: string | null
          programme_name?: string | null
          source?: string | null
          stage?: Database["public"]["Enums"]["application_stage"]
          student_name: string
          study_level?: string | null
          tenant_id?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          agent_id?: string | null
          counsellor?: string | null
          created_at?: string
          destination?: string | null
          document_checklist?: Json | null
          email?: string
          id?: string
          intake?: string | null
          level?: string | null
          notes?: string | null
          phone?: string | null
          programme_id?: string | null
          programme_name?: string | null
          source?: string | null
          stage?: Database["public"]["Enums"]["application_stage"]
          student_name?: string
          study_level?: string | null
          tenant_id?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "applications_programme_id_fkey"
            columns: ["programme_id"]
            isOneToOne: false
            referencedRelation: "programmes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "applications_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "applications_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      approval_readiness: {
        Row: {
          due_at: string | null
          evidence_reference: string | null
          framework: string
          id: string
          notes: string | null
          owner_id: string | null
          requirement_id: string
          reviewed_at: string | null
          reviewer_id: string | null
          scope_reference: string
          scope_type: string
          status: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          due_at?: string | null
          evidence_reference?: string | null
          framework: string
          id?: string
          notes?: string | null
          owner_id?: string | null
          requirement_id: string
          reviewed_at?: string | null
          reviewer_id?: string | null
          scope_reference: string
          scope_type: string
          status?: string
          tenant_id: string
        }
        Update: {
          due_at?: string | null
          evidence_reference?: string | null
          framework?: string
          id?: string
          notes?: string | null
          owner_id?: string | null
          requirement_id?: string
          reviewed_at?: string | null
          reviewer_id?: string | null
          scope_reference?: string
          scope_type?: string
          status?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "approval_readiness_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "approval_readiness_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "approval_readiness_tenant_id_requirement_id_fkey"
            columns: ["tenant_id", "requirement_id"]
            isOneToOne: false
            referencedRelation: "regulatory_requirements"
            referencedColumns: ["tenant_id", "id"]
          },
        ]
      }
      assessor_decisions: {
        Row: {
          ai_agreement: string | null
          ai_draft_id: string | null
          ai_variance: number | null
          assessor_id: string
          criteria_decisions: NonNullable<Json>
          decided_at: string
          decision: string
          declaration_accepted: boolean
          feedback: string | null
          id: string
          raw_grade: number | null
          submission_attempt_id: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          ai_agreement?: string | null
          ai_draft_id?: string | null
          ai_variance?: number | null
          assessor_id: string
          criteria_decisions?: NonNullable<Json>
          decided_at?: string
          decision: string
          declaration_accepted?: boolean
          feedback?: string | null
          id?: string
          raw_grade?: number | null
          submission_attempt_id: string
          tenant_id: string
        }
        Update: {
          ai_agreement?: string | null
          ai_draft_id?: string | null
          ai_variance?: number | null
          assessor_id?: string
          criteria_decisions?: NonNullable<Json>
          decided_at?: string
          decision?: string
          declaration_accepted?: boolean
          feedback?: string | null
          id?: string
          raw_grade?: number | null
          submission_attempt_id?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "assessor_decisions_tenant_id_ai_draft_id_fkey"
            columns: ["tenant_id", "ai_draft_id"]
            isOneToOne: false
            referencedRelation: "ai_assessment_drafts"
            referencedColumns: ["tenant_id", "id"]
          },
          {
            foreignKeyName: "assessor_decisions_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assessor_decisions_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assessor_decisions_tenant_id_submission_attempt_id_fkey"
            columns: ["tenant_id", "submission_attempt_id"]
            isOneToOne: false
            referencedRelation: "submission_attempts"
            referencedColumns: ["tenant_id", "id"]
          },
        ]
      }
      assignments: {
        Row: {
          created_at: string
          deadline: string
          description: string | null
          id: string
          max_marks: number
          module_id: string | null
          status: string
          tenant_id: string
          title: string
          type: string
          updated_at: string
          word_count: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          deadline: string
          description?: string | null
          id?: string
          max_marks?: number
          module_id?: string | null
          status?: string
          tenant_id: string
          title: string
          type?: string
          updated_at?: string
          word_count?: string | null
        }
        Update: {
          created_at?: string
          deadline?: string
          description?: string | null
          id?: string
          max_marks?: number
          module_id?: string | null
          status?: string
          tenant_id?: string
          title?: string
          type?: string
          updated_at?: string
          word_count?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "assignments_module_id_fkey"
            columns: ["module_id"]
            isOneToOne: false
            referencedRelation: "modules"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assignments_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assignments_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      attendance_corrections: {
        Row: {
          attendance_date: string
          created_at: string
          id: string
          module_id: string
          original_method: string | null
          original_status: Database["public"]["Enums"]["attendance_status"]
          reason: string
          record_id: string
          requested_by: string
          requested_status: Database["public"]["Enums"]["attendance_status"]
          review_reason: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          state: string
          student_id: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          attendance_date: string
          created_at?: string
          id: string
          module_id: string
          original_method?: string | null
          original_status: Database["public"]["Enums"]["attendance_status"]
          reason: string
          record_id: string
          requested_by: string
          requested_status: Database["public"]["Enums"]["attendance_status"]
          review_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          state?: string
          student_id: string
          tenant_id: string
        }
        Update: {
          attendance_date?: string
          created_at?: string
          id?: string
          module_id?: string
          original_method?: string | null
          original_status?: Database["public"]["Enums"]["attendance_status"]
          reason?: string
          record_id?: string
          requested_by?: string
          requested_status?: Database["public"]["Enums"]["attendance_status"]
          review_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          state?: string
          student_id?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "attendance_corrections_record_id_fkey"
            columns: ["record_id"]
            isOneToOne: false
            referencedRelation: "attendance_records"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_corrections_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_corrections_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      attendance_records: {
        Row: {
          created_at: string
          date: string
          id: string
          method: string | null
          module_id: string | null
          recorded_by: string | null
          status: Database["public"]["Enums"]["attendance_status"]
          student_id: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          date?: string
          id?: string
          method?: string | null
          module_id?: string | null
          recorded_by?: string | null
          status?: Database["public"]["Enums"]["attendance_status"]
          student_id: string
          tenant_id: string
        }
        Update: {
          created_at?: string
          date?: string
          id?: string
          method?: string | null
          module_id?: string | null
          recorded_by?: string | null
          status?: Database["public"]["Enums"]["attendance_status"]
          student_id?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "attendance_records_module_id_fkey"
            columns: ["module_id"]
            isOneToOne: false
            referencedRelation: "modules"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_records_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_records_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_logs: {
        Row: {
          action: string
          created_at: string
          details: Json | null
          entity_id: string | null
          entity_type: string
          id: string
          ip_address: string | null
          tenant_id: string | null
          user_email: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          created_at?: string
          details?: Json | null
          entity_id?: string | null
          entity_type: string
          id?: string
          ip_address?: string | null
          tenant_id?: string | null
          user_email?: string | null
          user_id?: string | null
        }
        Update: {
          action?: string
          created_at?: string
          details?: Json | null
          entity_id?: string | null
          entity_type?: string
          id?: string
          ip_address?: string | null
          tenant_id?: string | null
          user_email?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "audit_logs_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "audit_logs_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      career_organisations: {
        Row: {
          city: string | null
          country: string | null
          created_at: string
          id: string
          name: string
          organisation_type: string
          partner_status: string
          tenant_id: string
          verified: boolean
          website: string | null
        }
        ComputedFields: never
        Insert: {
          city?: string | null
          country?: string | null
          created_at?: string
          id?: string
          name: string
          organisation_type: string
          partner_status?: string
          tenant_id: string
          verified?: boolean
          website?: string | null
        }
        Update: {
          city?: string | null
          country?: string | null
          created_at?: string
          id?: string
          name?: string
          organisation_type?: string
          partner_status?: string
          tenant_id?: string
          verified?: boolean
          website?: string | null
        }
        Relationships: []
      }
      cctv_access_events: {
        Row: {
          camera_id: string
          created_at: string
          ends_at: string | null
          id: string
          mode: string
          reason: string | null
          starts_at: string | null
          tenant_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          camera_id: string
          created_at?: string
          ends_at?: string | null
          id?: string
          mode: string
          reason?: string | null
          starts_at?: string | null
          tenant_id: string
          user_id: string
        }
        Update: {
          camera_id?: string
          created_at?: string
          ends_at?: string | null
          id?: string
          mode?: string
          reason?: string | null
          starts_at?: string | null
          tenant_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "cctv_access_events_camera_id_fkey"
            columns: ["camera_id"]
            isOneToOne: false
            referencedRelation: "unipathway_cctv_cameras"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cctv_access_events_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cctv_access_events_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      cctv_cameras: {
        Row: {
          audio_enabled: boolean
          camera_code: string
          display_name: string
          id: string
          last_health_at: string | null
          location_description: string | null
          nvr_channel: string | null
          recording_enabled: boolean
          retention_days: number
          status: string
          stream_reference: string | null
          tenant_id: string
          zone_id: string | null
        }
        ComputedFields: never
        Insert: {
          audio_enabled?: boolean
          camera_code: string
          display_name: string
          id?: string
          last_health_at?: string | null
          location_description?: string | null
          nvr_channel?: string | null
          recording_enabled?: boolean
          retention_days?: number
          status?: string
          stream_reference?: string | null
          tenant_id: string
          zone_id?: string | null
        }
        Update: {
          audio_enabled?: boolean
          camera_code?: string
          display_name?: string
          id?: string
          last_health_at?: string | null
          location_description?: string | null
          nvr_channel?: string | null
          recording_enabled?: boolean
          retention_days?: number
          status?: string
          stream_reference?: string | null
          tenant_id?: string
          zone_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "cctv_cameras_zone_id_fkey"
            columns: ["zone_id"]
            isOneToOne: false
            referencedRelation: "centre_security_zones"
            referencedColumns: ["id"]
          },
        ]
      }
      cctv_view_sessions: {
        Row: {
          camera_id: string
          ended_at: string | null
          export_reason: string | null
          exported: boolean
          id: string
          playback_from: string | null
          playback_to: string | null
          purpose: string
          started_at: string
          tenant_id: string
          viewer_user_id: string
        }
        ComputedFields: never
        Insert: {
          camera_id: string
          ended_at?: string | null
          export_reason?: string | null
          exported?: boolean
          id?: string
          playback_from?: string | null
          playback_to?: string | null
          purpose: string
          started_at?: string
          tenant_id: string
          viewer_user_id: string
        }
        Update: {
          camera_id?: string
          ended_at?: string | null
          export_reason?: string | null
          exported?: boolean
          id?: string
          playback_from?: string | null
          playback_to?: string | null
          purpose?: string
          started_at?: string
          tenant_id?: string
          viewer_user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "cctv_view_sessions_camera_id_fkey"
            columns: ["camera_id"]
            isOneToOne: false
            referencedRelation: "cctv_cameras"
            referencedColumns: ["id"]
          },
        ]
      }
      centre_access_credentials: {
        Row: {
          credential_reference_hash: string
          credential_type: string
          holder_type: string
          holder_user_id: string | null
          id: string
          status: string
          tenant_id: string
          valid_from: string
          valid_until: string | null
        }
        ComputedFields: never
        Insert: {
          credential_reference_hash: string
          credential_type: string
          holder_type: string
          holder_user_id?: string | null
          id?: string
          status?: string
          tenant_id: string
          valid_from?: string
          valid_until?: string | null
        }
        Update: {
          credential_reference_hash?: string
          credential_type?: string
          holder_type?: string
          holder_user_id?: string | null
          id?: string
          status?: string
          tenant_id?: string
          valid_from?: string
          valid_until?: string | null
        }
        Relationships: []
      }
      centre_access_events: {
        Row: {
          credential_id: string | null
          decision: string
          device_reference: string | null
          direction: string
          gate_id: string
          id: string
          metadata: NonNullable<Json>
          occurred_at: string
          reason: string | null
          security_user_id: string | null
          tenant_id: string
          visitor_id: string | null
        }
        ComputedFields: never
        Insert: {
          credential_id?: string | null
          decision: string
          device_reference?: string | null
          direction: string
          gate_id: string
          id?: string
          metadata?: NonNullable<Json>
          occurred_at?: string
          reason?: string | null
          security_user_id?: string | null
          tenant_id: string
          visitor_id?: string | null
        }
        Update: {
          credential_id?: string | null
          decision?: string
          device_reference?: string | null
          direction?: string
          gate_id?: string
          id?: string
          metadata?: NonNullable<Json>
          occurred_at?: string
          reason?: string | null
          security_user_id?: string | null
          tenant_id?: string
          visitor_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "centre_access_events_credential_id_fkey"
            columns: ["credential_id"]
            isOneToOne: false
            referencedRelation: "centre_access_credentials"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "centre_access_events_visitor_id_fkey"
            columns: ["visitor_id"]
            isOneToOne: false
            referencedRelation: "centre_visitors"
            referencedColumns: ["id"]
          },
        ]
      }
      centre_access_zone_permissions: {
        Row: {
          credential_id: string
          granted_by: string
          id: string
          status: string
          tenant_id: string
          valid_from: string
          valid_until: string | null
          zone_id: string
        }
        ComputedFields: never
        Insert: {
          credential_id: string
          granted_by: string
          id?: string
          status?: string
          tenant_id: string
          valid_from?: string
          valid_until?: string | null
          zone_id: string
        }
        Update: {
          credential_id?: string
          granted_by?: string
          id?: string
          status?: string
          tenant_id?: string
          valid_from?: string
          valid_until?: string | null
          zone_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "centre_access_zone_permissions_credential_id_fkey"
            columns: ["credential_id"]
            isOneToOne: false
            referencedRelation: "centre_access_credentials"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "centre_access_zone_permissions_zone_id_fkey"
            columns: ["zone_id"]
            isOneToOne: false
            referencedRelation: "centre_security_zones"
            referencedColumns: ["id"]
          },
        ]
      }
      centre_fee_accrual_receipts: {
        Row: {
          accrued_at: string
          settlement_id: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          accrued_at?: string
          settlement_id: string
          tenant_id: string
        }
        Update: {
          accrued_at?: string
          settlement_id?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "centre_fee_accrual_receipts_tenant_id_settlement_id_fkey"
            columns: ["tenant_id", "settlement_id"]
            isOneToOne: true
            referencedRelation: "centre_fee_settlements"
            referencedColumns: ["tenant_id", "id"]
          },
        ]
      }
      centre_fee_attributions: {
        Row: {
          approved_by: string
          evidence_ref: string
          id: string
          locked_at: string
          referrer_id: string
          student_user_id: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          approved_by: string
          evidence_ref: string
          id?: string
          locked_at?: string
          referrer_id: string
          student_user_id: string
          tenant_id: string
        }
        Update: {
          approved_by?: string
          evidence_ref?: string
          id?: string
          locked_at?: string
          referrer_id?: string
          student_user_id?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "centre_fee_attributions_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "centre_fee_attributions_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "centre_fee_attributions_tenant_id_referrer_id_fkey"
            columns: ["tenant_id", "referrer_id"]
            isOneToOne: false
            referencedRelation: "centre_fee_referrers"
            referencedColumns: ["tenant_id", "id"]
          },
        ]
      }
      centre_fee_commission_lines: {
        Row: {
          bps: number
          created_at: string
          id: string
          kind: string
          payee_referrer_id: string
          settlement_id: string
          signed_pkr: number
          status: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          bps: number
          created_at?: string
          id?: string
          kind: string
          payee_referrer_id: string
          settlement_id: string
          signed_pkr: number
          status?: string
          tenant_id: string
        }
        Update: {
          bps?: number
          created_at?: string
          id?: string
          kind?: string
          payee_referrer_id?: string
          settlement_id?: string
          signed_pkr?: number
          status?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "centre_fee_commission_lines_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "centre_fee_commission_lines_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "centre_fee_commission_lines_tenant_id_payee_referrer_id_fkey"
            columns: ["tenant_id", "payee_referrer_id"]
            isOneToOne: false
            referencedRelation: "centre_fee_referrers"
            referencedColumns: ["tenant_id", "id"]
          },
          {
            foreignKeyName: "centre_fee_commission_lines_tenant_id_settlement_id_fkey"
            columns: ["tenant_id", "settlement_id"]
            isOneToOne: false
            referencedRelation: "centre_fee_settlements"
            referencedColumns: ["tenant_id", "id"]
          },
        ]
      }
      centre_fee_referrers: {
        Row: {
          active: boolean
          centre_bps: number
          contract_ref: string
          created_at: string
          designation: string
          direct_bps: number
          display_name: string
          id: string
          tenant_id: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          centre_bps?: number
          contract_ref: string
          created_at?: string
          designation: string
          direct_bps: number
          display_name: string
          id?: string
          tenant_id: string
          user_id?: string | null
        }
        Update: {
          active?: boolean
          centre_bps?: number
          contract_ref?: string
          created_at?: string
          designation?: string
          direct_bps?: number
          display_name?: string
          id?: string
          tenant_id?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "centre_fee_referrers_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "centre_fee_referrers_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      centre_fee_settlements: {
        Row: {
          created_at: string
          eligible_gross_pkr: number
          id: string
          kind: string
          original_event_id: string | null
          payment_system: string
          source_payment_id: string
          student_user_id: string
          tenant_id: string
          verification_ref: string
          verified_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          eligible_gross_pkr: number
          id?: string
          kind: string
          original_event_id?: string | null
          payment_system: string
          source_payment_id: string
          student_user_id: string
          tenant_id: string
          verification_ref: string
          verified_at: string
        }
        Update: {
          created_at?: string
          eligible_gross_pkr?: number
          id?: string
          kind?: string
          original_event_id?: string | null
          payment_system?: string
          source_payment_id?: string
          student_user_id?: string
          tenant_id?: string
          verification_ref?: string
          verified_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "centre_fee_settlements_original_event_id_fkey"
            columns: ["original_event_id"]
            isOneToOne: false
            referencedRelation: "centre_fee_settlements"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "centre_fee_settlements_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "centre_fee_settlements_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      centre_it_assets: {
        Row: {
          asset_tag: string
          assigned_room: string | null
          device_type: string
          disk_encryption_verified: boolean
          endpoint_management_status: string | null
          id: string
          last_inventory_at: string | null
          make_model: string | null
          metadata: NonNullable<Json>
          secure_location: string
          serial_reference: string | null
          status: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          asset_tag: string
          assigned_room?: string | null
          device_type?: string
          disk_encryption_verified?: boolean
          endpoint_management_status?: string | null
          id?: string
          last_inventory_at?: string | null
          make_model?: string | null
          metadata?: NonNullable<Json>
          secure_location: string
          serial_reference?: string | null
          status?: string
          tenant_id: string
        }
        Update: {
          asset_tag?: string
          assigned_room?: string | null
          device_type?: string
          disk_encryption_verified?: boolean
          endpoint_management_status?: string | null
          id?: string
          last_inventory_at?: string | null
          make_model?: string | null
          metadata?: NonNullable<Json>
          secure_location?: string
          serial_reference?: string | null
          status?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "centre_it_assets_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "centre_it_assets_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      centre_occupancy: {
        Row: {
          in_building: boolean
          last_event_at: string | null
          last_gate_id: string | null
          person_key: string
          person_type: string
          tenant_id: string
          user_id: string | null
          visitor_id: string | null
        }
        ComputedFields: never
        Insert: {
          in_building?: boolean
          last_event_at?: string | null
          last_gate_id?: string | null
          person_key: string
          person_type: string
          tenant_id: string
          user_id?: string | null
          visitor_id?: string | null
        }
        Update: {
          in_building?: boolean
          last_event_at?: string | null
          last_gate_id?: string | null
          person_key?: string
          person_type?: string
          tenant_id?: string
          user_id?: string | null
          visitor_id?: string | null
        }
        Relationships: []
      }
      centre_security_zones: {
        Row: {
          access_roles: string[]
          active: boolean
          id: string
          name: string
          risk_level: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          access_roles?: string[]
          active?: boolean
          id?: string
          name: string
          risk_level?: string
          tenant_id: string
        }
        Update: {
          access_roles?: string[]
          active?: boolean
          id?: string
          name?: string
          risk_level?: string
          tenant_id?: string
        }
        Relationships: []
      }
      centre_visitors: {
        Row: {
          checked_in_at: string | null
          checked_out_at: string | null
          created_at: string
          full_name: string
          host_user_id: string | null
          id: string
          id_reference_masked: string | null
          id_type: string | null
          pass_number: string
          purpose: string | null
          status: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          checked_in_at?: string | null
          checked_out_at?: string | null
          created_at?: string
          full_name: string
          host_user_id?: string | null
          id?: string
          id_reference_masked?: string | null
          id_type?: string | null
          pass_number: string
          purpose?: string | null
          status?: string
          tenant_id: string
        }
        Update: {
          checked_in_at?: string | null
          checked_out_at?: string | null
          created_at?: string
          full_name?: string
          host_user_id?: string | null
          id?: string
          id_reference_masked?: string | null
          id_type?: string | null
          pass_number?: string
          purpose?: string | null
          status?: string
          tenant_id?: string
        }
        Relationships: []
      }
      certificate_verifications: {
        Row: {
          awarding_body: string
          certificate_number: string
          created_at: string
          expiry_date: string | null
          grade: string | null
          id: string
          issue_date: string
          level: string
          programme_title: string
          status: string
          student_name: string
          tenant_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          awarding_body?: string
          certificate_number: string
          created_at?: string
          expiry_date?: string | null
          grade?: string | null
          id?: string
          issue_date: string
          level: string
          programme_title: string
          status?: string
          student_name: string
          tenant_id?: string | null
          updated_at?: string
        }
        Update: {
          awarding_body?: string
          certificate_number?: string
          created_at?: string
          expiry_date?: string | null
          grade?: string | null
          id?: string
          issue_date?: string
          level?: string
          programme_title?: string
          status?: string
          student_name?: string
          tenant_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "certificate_verifications_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "certificate_verifications_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      classroom_recordings: {
        Row: {
          class_release_session_id: string | null
          created_at: string
          description: string | null
          duration_seconds: number | null
          file_size_mb: number | null
          host_id: string
          host_name: string | null
          id: string
          recorded_at: string
          recording_url: string | null
          room_name: string
          session_id: string | null
          status: string
          tenant_id: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          class_release_session_id?: string | null
          created_at?: string
          description?: string | null
          duration_seconds?: number | null
          file_size_mb?: number | null
          host_id: string
          host_name?: string | null
          id?: string
          recorded_at?: string
          recording_url?: string | null
          room_name: string
          session_id?: string | null
          status?: string
          tenant_id?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          class_release_session_id?: string | null
          created_at?: string
          description?: string | null
          duration_seconds?: number | null
          file_size_mb?: number | null
          host_id?: string
          host_name?: string | null
          id?: string
          recorded_at?: string
          recording_url?: string | null
          room_name?: string
          session_id?: string | null
          status?: string
          tenant_id?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "classroom_recordings_class_release_session_id_fkey"
            columns: ["class_release_session_id"]
            isOneToOne: false
            referencedRelation: "live_class_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "classroom_recordings_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "classroom_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "classroom_recordings_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "classroom_recordings_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      classroom_sessions: {
        Row: {
          created_at: string
          display_name: string
          ended_at: string | null
          host_id: string
          id: string
          module_id: string | null
          participant_count: number
          recording_url: string | null
          room_name: string
          started_at: string
          status: string
          tenant_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          display_name: string
          ended_at?: string | null
          host_id: string
          id?: string
          module_id?: string | null
          participant_count?: number
          recording_url?: string | null
          room_name: string
          started_at?: string
          status?: string
          tenant_id?: string | null
        }
        Update: {
          created_at?: string
          display_name?: string
          ended_at?: string | null
          host_id?: string
          id?: string
          module_id?: string | null
          participant_count?: number
          recording_url?: string | null
          room_name?: string
          started_at?: string
          status?: string
          tenant_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "classroom_sessions_module_id_fkey"
            columns: ["module_id"]
            isOneToOne: false
            referencedRelation: "modules"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "classroom_sessions_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "classroom_sessions_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      competitions: {
        Row: {
          city: string | null
          competition_stage: string
          competition_type: string
          created_at: string
          ends_at: string | null
          fee_currency: string
          fee_notes: string | null
          host_name: string | null
          id: string
          participant_fee: number
          province: string | null
          registration_deadline: string | null
          rules: string | null
          scope: string
          sponsor_name: string | null
          sponsor_value: number | null
          starts_at: string | null
          status: string
          tenant_id: string
          title: string
          venue: string | null
        }
        ComputedFields: never
        Insert: {
          city?: string | null
          competition_stage?: string
          competition_type: string
          created_at?: string
          ends_at?: string | null
          fee_currency?: string
          fee_notes?: string | null
          host_name?: string | null
          id?: string
          participant_fee?: number
          province?: string | null
          registration_deadline?: string | null
          rules?: string | null
          scope: string
          sponsor_name?: string | null
          sponsor_value?: number | null
          starts_at?: string | null
          status?: string
          tenant_id: string
          title: string
          venue?: string | null
        }
        Update: {
          city?: string | null
          competition_stage?: string
          competition_type?: string
          created_at?: string
          ends_at?: string | null
          fee_currency?: string
          fee_notes?: string | null
          host_name?: string | null
          id?: string
          participant_fee?: number
          province?: string | null
          registration_deadline?: string | null
          rules?: string | null
          scope?: string
          sponsor_name?: string | null
          sponsor_value?: number | null
          starts_at?: string | null
          status?: string
          tenant_id?: string
          title?: string
          venue?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "competitions_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "competitions_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      compliance_checklists: {
        Row: {
          awarding_body: string
          category: string
          completed_at: string | null
          completed_by: string | null
          created_at: string
          due_date: string | null
          evidence_notes: string | null
          evidence_url: string | null
          id: string
          is_completed: boolean
          item_description: string | null
          item_title: string
          priority: string
          tenant_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          awarding_body: string
          category: string
          completed_at?: string | null
          completed_by?: string | null
          created_at?: string
          due_date?: string | null
          evidence_notes?: string | null
          evidence_url?: string | null
          id?: string
          is_completed?: boolean
          item_description?: string | null
          item_title: string
          priority?: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          awarding_body?: string
          category?: string
          completed_at?: string | null
          completed_by?: string | null
          created_at?: string
          due_date?: string | null
          evidence_notes?: string | null
          evidence_url?: string | null
          id?: string
          is_completed?: boolean
          item_description?: string | null
          item_title?: string
          priority?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "compliance_checklists_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "compliance_checklists_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      consent_records: {
        Row: {
          consent_type: string
          created_at: string
          granted: boolean
          id: string
          ip_address: string | null
          user_agent: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          consent_type: string
          created_at?: string
          granted?: boolean
          id?: string
          ip_address?: string | null
          user_agent?: string | null
          user_id: string
        }
        Update: {
          consent_type?: string
          created_at?: string
          granted?: boolean
          id?: string
          ip_address?: string | null
          user_agent?: string | null
          user_id?: string
        }
        Relationships: []
      }
      conversation_participants: {
        Row: {
          conversation_id: string
          id: string
          joined_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          conversation_id: string
          id?: string
          joined_at?: string
          user_id: string
        }
        Update: {
          conversation_id?: string
          id?: string
          joined_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "conversation_participants_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      conversations: {
        Row: {
          created_at: string
          id: string
          name: string | null
          tenant_id: string | null
          type: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name?: string | null
          tenant_id?: string | null
          type?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string | null
          tenant_id?: string | null
          type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "conversations_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversations_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      corporate_course_offers: {
        Row: {
          agreed_price_pkr: number | null
          agreement_ref: string | null
          city: string | null
          corporate_account_id: string
          course_id: string
          delivery_mode: string | null
          id: string
          proposed_by: string | null
          review_ref: string | null
          reviewed_by: string | null
          seat_revision: number
          seats: number | null
          starts_on: string | null
          status: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          agreed_price_pkr?: number | null
          agreement_ref?: string | null
          city?: string | null
          corporate_account_id: string
          course_id: string
          delivery_mode?: string | null
          id?: string
          proposed_by?: string | null
          review_ref?: string | null
          reviewed_by?: string | null
          seat_revision?: number
          seats?: number | null
          starts_on?: string | null
          status?: string
          tenant_id: string
        }
        Update: {
          agreed_price_pkr?: number | null
          agreement_ref?: string | null
          city?: string | null
          corporate_account_id?: string
          course_id?: string
          delivery_mode?: string | null
          id?: string
          proposed_by?: string | null
          review_ref?: string | null
          reviewed_by?: string | null
          seat_revision?: number
          seats?: number | null
          starts_on?: string | null
          status?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "corporate_course_offers_tenant_id_corporate_account_id_fkey"
            columns: ["tenant_id", "corporate_account_id"]
            isOneToOne: false
            referencedRelation: "corporate_learning_accounts"
            referencedColumns: ["tenant_id", "id"]
          },
          {
            foreignKeyName: "corporate_course_offers_tenant_id_course_id_fkey"
            columns: ["tenant_id", "course_id"]
            isOneToOne: false
            referencedRelation: "course_catalogue"
            referencedColumns: ["tenant_id", "id"]
          },
          {
            foreignKeyName: "corporate_course_offers_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "corporate_course_offers_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      corporate_learners: {
        Row: {
          completed_at: string | null
          corporate_account_id: string
          course_offer_id: string | null
          department: string | null
          employee_reference: string | null
          enrolled_at: string | null
          id: string
          learner_user_id: string | null
          manager_reference: string | null
          status: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          corporate_account_id: string
          course_offer_id?: string | null
          department?: string | null
          employee_reference?: string | null
          enrolled_at?: string | null
          id?: string
          learner_user_id?: string | null
          manager_reference?: string | null
          status?: string
          tenant_id: string
        }
        Update: {
          completed_at?: string | null
          corporate_account_id?: string
          course_offer_id?: string | null
          department?: string | null
          employee_reference?: string | null
          enrolled_at?: string | null
          id?: string
          learner_user_id?: string | null
          manager_reference?: string | null
          status?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "corporate_learners_tenant_id_corporate_account_id_fkey"
            columns: ["tenant_id", "corporate_account_id"]
            isOneToOne: false
            referencedRelation: "corporate_learning_accounts"
            referencedColumns: ["tenant_id", "id"]
          },
          {
            foreignKeyName: "corporate_learners_tenant_id_course_offer_id_fkey"
            columns: ["tenant_id", "course_offer_id"]
            isOneToOne: false
            referencedRelation: "corporate_course_offers"
            referencedColumns: ["tenant_id", "id"]
          },
          {
            foreignKeyName: "corporate_learners_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "corporate_learners_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      corporate_learning_accounts: {
        Row: {
          account_manager_id: string | null
          active: boolean
          billing_model: string
          company_name: string
          created_at: string
          employer_id: string | null
          id: string
          organisation_id: string | null
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          account_manager_id?: string | null
          active?: boolean
          billing_model?: string
          company_name: string
          created_at?: string
          employer_id?: string | null
          id?: string
          organisation_id?: string | null
          tenant_id: string
        }
        Update: {
          account_manager_id?: string | null
          active?: boolean
          billing_model?: string
          company_name?: string
          created_at?: string
          employer_id?: string | null
          id?: string
          organisation_id?: string | null
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "corporate_learning_accounts_employer_id_fkey"
            columns: ["employer_id"]
            isOneToOne: false
            referencedRelation: "unipathway_employer_organisations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "corporate_learning_accounts_organisation_id_fkey"
            columns: ["organisation_id"]
            isOneToOne: false
            referencedRelation: "career_organisations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "corporate_learning_accounts_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "corporate_learning_accounts_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      corporate_seat_allocations: {
        Row: {
          accepted_at: string | null
          employee_email: string | null
          employee_name: string
          employee_reference: string | null
          id: string
          invitation_status: string
          invited_at: string | null
          learner_user_id: string | null
          offer_id: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          employee_email?: string | null
          employee_name: string
          employee_reference?: string | null
          id?: string
          invitation_status?: string
          invited_at?: string | null
          learner_user_id?: string | null
          offer_id: string
          tenant_id: string
        }
        Update: {
          accepted_at?: string | null
          employee_email?: string | null
          employee_name?: string
          employee_reference?: string | null
          id?: string
          invitation_status?: string
          invited_at?: string | null
          learner_user_id?: string | null
          offer_id?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "corporate_seat_allocations_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "corporate_seat_allocations_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "corporate_seat_allocations_tenant_id_offer_id_fkey"
            columns: ["tenant_id", "offer_id"]
            isOneToOne: false
            referencedRelation: "corporate_course_offers"
            referencedColumns: ["tenant_id", "id"]
          },
        ]
      }
      course_catalogue: {
        Row: {
          active: boolean
          approval_status: string
          awarding_route: string
          corporate_price_pkr: number | null
          course_family: string
          created_at: string
          delivery_modes: string[]
          department_id: string | null
          description: string | null
          duration_unit: string | null
          duration_value: number | null
          employer_placement_supported: boolean
          entry_requirements: NonNullable<Json>
          external_code: string | null
          id: string
          level: string | null
          practical_required: boolean
          price_pkr: number | null
          school_id: string | null
          slug: string
          tenant_id: string
          title: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          approval_status?: string
          awarding_route?: string
          corporate_price_pkr?: number | null
          course_family: string
          created_at?: string
          delivery_modes?: string[]
          department_id?: string | null
          description?: string | null
          duration_unit?: string | null
          duration_value?: number | null
          employer_placement_supported?: boolean
          entry_requirements?: NonNullable<Json>
          external_code?: string | null
          id?: string
          level?: string | null
          practical_required?: boolean
          price_pkr?: number | null
          school_id?: string | null
          slug: string
          tenant_id: string
          title: string
        }
        Update: {
          active?: boolean
          approval_status?: string
          awarding_route?: string
          corporate_price_pkr?: number | null
          course_family?: string
          created_at?: string
          delivery_modes?: string[]
          department_id?: string | null
          description?: string | null
          duration_unit?: string | null
          duration_value?: number | null
          employer_placement_supported?: boolean
          entry_requirements?: NonNullable<Json>
          external_code?: string | null
          id?: string
          level?: string | null
          practical_required?: boolean
          price_pkr?: number | null
          school_id?: string | null
          slug?: string
          tenant_id?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "course_catalogue_tenant_id_department_id_fkey"
            columns: ["tenant_id", "department_id"]
            isOneToOne: false
            referencedRelation: "school_departments"
            referencedColumns: ["tenant_id", "id"]
          },
          {
            foreignKeyName: "course_catalogue_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_catalogue_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_catalogue_tenant_id_school_id_fkey"
            columns: ["tenant_id", "school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["tenant_id", "id"]
          },
        ]
      }
      course_cohorts: {
        Row: {
          capacity: number | null
          city: string | null
          cohort_reference: string
          course_id: string
          delivery_mode: string
          ends_on: string | null
          id: string
          payment_model: string
          sponsor_fee_pkr: number
          starts_on: string | null
          status: string
          student_fee_pkr: number
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          capacity?: number | null
          city?: string | null
          cohort_reference: string
          course_id: string
          delivery_mode: string
          ends_on?: string | null
          id?: string
          payment_model?: string
          sponsor_fee_pkr?: number
          starts_on?: string | null
          status?: string
          student_fee_pkr?: number
          tenant_id: string
        }
        Update: {
          capacity?: number | null
          city?: string | null
          cohort_reference?: string
          course_id?: string
          delivery_mode?: string
          ends_on?: string | null
          id?: string
          payment_model?: string
          sponsor_fee_pkr?: number
          starts_on?: string | null
          status?: string
          student_fee_pkr?: number
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "course_cohorts_tenant_id_course_id_fkey"
            columns: ["tenant_id", "course_id"]
            isOneToOne: false
            referencedRelation: "course_catalogue"
            referencedColumns: ["tenant_id", "id"]
          },
          {
            foreignKeyName: "course_cohorts_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_cohorts_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      course_enrolment_requests: {
        Row: {
          cohort_id: string | null
          course_id: string
          created_at: string
          decided_at: string | null
          decided_by: string | null
          eligibility_snapshot: NonNullable<Json>
          fee_snapshot: NonNullable<Json>
          funding_application_id: string | null
          id: string
          status: string
          student_id: string
          submitted_at: string | null
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          cohort_id?: string | null
          course_id: string
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          eligibility_snapshot?: NonNullable<Json>
          fee_snapshot?: NonNullable<Json>
          funding_application_id?: string | null
          id?: string
          status?: string
          student_id: string
          submitted_at?: string | null
          tenant_id: string
        }
        Update: {
          cohort_id?: string | null
          course_id?: string
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          eligibility_snapshot?: NonNullable<Json>
          fee_snapshot?: NonNullable<Json>
          funding_application_id?: string | null
          id?: string
          status?: string
          student_id?: string
          submitted_at?: string | null
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "course_enrolment_requests_tenant_id_cohort_id_fkey"
            columns: ["tenant_id", "cohort_id"]
            isOneToOne: false
            referencedRelation: "course_cohorts"
            referencedColumns: ["tenant_id", "id"]
          },
          {
            foreignKeyName: "course_enrolment_requests_tenant_id_course_id_fkey"
            columns: ["tenant_id", "course_id"]
            isOneToOne: false
            referencedRelation: "course_catalogue"
            referencedColumns: ["tenant_id", "id"]
          },
          {
            foreignKeyName: "course_enrolment_requests_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_enrolment_requests_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_enrolment_requests_tenant_id_funding_application_id_fkey"
            columns: ["tenant_id", "funding_application_id"]
            isOneToOne: false
            referencedRelation: "student_funding_applications"
            referencedColumns: ["tenant_id", "id"]
          },
        ]
      }
      course_factory_reviews: {
        Row: {
          checklist: NonNullable<Json>
          comments: string | null
          course_id: string
          id: string
          review_stage: string
          reviewed_at: string | null
          reviewer_id: string | null
          status: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          checklist?: NonNullable<Json>
          comments?: string | null
          course_id: string
          id?: string
          review_stage: string
          reviewed_at?: string | null
          reviewer_id?: string | null
          status?: string
          tenant_id: string
        }
        Update: {
          checklist?: NonNullable<Json>
          comments?: string | null
          course_id?: string
          id?: string
          review_stage?: string
          reviewed_at?: string | null
          reviewer_id?: string | null
          status?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "course_factory_reviews_tenant_id_course_id_fkey"
            columns: ["tenant_id", "course_id"]
            isOneToOne: false
            referencedRelation: "course_catalogue"
            referencedColumns: ["tenant_id", "id"]
          },
          {
            foreignKeyName: "course_factory_reviews_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_factory_reviews_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      curriculum_outcomes: {
        Row: {
          assessment_criteria: NonNullable<Json>
          awarding_body: string
          created_at: string
          glh: number | null
          id: string
          learning_outcome: string
          learning_outcome_code: string
          module_id: string
          specification_version: string | null
          tenant_id: string
          tqt: number | null
        }
        ComputedFields: never
        Insert: {
          assessment_criteria?: NonNullable<Json>
          awarding_body: string
          created_at?: string
          glh?: number | null
          id?: string
          learning_outcome: string
          learning_outcome_code: string
          module_id: string
          specification_version?: string | null
          tenant_id: string
          tqt?: number | null
        }
        Update: {
          assessment_criteria?: NonNullable<Json>
          awarding_body?: string
          created_at?: string
          glh?: number | null
          id?: string
          learning_outcome?: string
          learning_outcome_code?: string
          module_id?: string
          specification_version?: string | null
          tenant_id?: string
          tqt?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "curriculum_outcomes_module_id_fkey"
            columns: ["module_id"]
            isOneToOne: false
            referencedRelation: "modules"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "curriculum_outcomes_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "curriculum_outcomes_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      e_signatures: {
        Row: {
          created_at: string
          document_id: string | null
          document_type: string
          full_name: string
          id: string
          ip_address: string | null
          signature_data: string
          signed_at: string
          tenant_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          document_id?: string | null
          document_type: string
          full_name: string
          id?: string
          ip_address?: string | null
          signature_data: string
          signed_at?: string
          tenant_id?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          document_id?: string | null
          document_type?: string
          full_name?: string
          id?: string
          ip_address?: string | null
          signature_data?: string
          signed_at?: string
          tenant_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "e_signatures_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "e_signatures_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      education_orders: {
        Row: {
          cohort_id: string | null
          course_id: string | null
          created_at: string
          discount_pkr: number
          enrolment_request_id: string | null
          id: string
          paid_at: string | null
          provider: string | null
          provider_reference: string | null
          purchaser_type: string
          purchaser_user_id: string | null
          sponsor_credit_pkr: number
          status: string
          subtotal_pkr: number
          tenant_id: string
          total_pkr: number
        }
        ComputedFields: never
        Insert: {
          cohort_id?: string | null
          course_id?: string | null
          created_at?: string
          discount_pkr?: number
          enrolment_request_id?: string | null
          id?: string
          paid_at?: string | null
          provider?: string | null
          provider_reference?: string | null
          purchaser_type: string
          purchaser_user_id?: string | null
          sponsor_credit_pkr?: number
          status?: string
          subtotal_pkr?: number
          tenant_id: string
          total_pkr?: number
        }
        Update: {
          cohort_id?: string | null
          course_id?: string | null
          created_at?: string
          discount_pkr?: number
          enrolment_request_id?: string | null
          id?: string
          paid_at?: string | null
          provider?: string | null
          provider_reference?: string | null
          purchaser_type?: string
          purchaser_user_id?: string | null
          sponsor_credit_pkr?: number
          status?: string
          subtotal_pkr?: number
          tenant_id?: string
          total_pkr?: number
        }
        Relationships: [
          {
            foreignKeyName: "education_orders_tenant_id_cohort_id_fkey"
            columns: ["tenant_id", "cohort_id"]
            isOneToOne: false
            referencedRelation: "course_cohorts"
            referencedColumns: ["tenant_id", "id"]
          },
          {
            foreignKeyName: "education_orders_tenant_id_course_id_fkey"
            columns: ["tenant_id", "course_id"]
            isOneToOne: false
            referencedRelation: "course_catalogue"
            referencedColumns: ["tenant_id", "id"]
          },
          {
            foreignKeyName: "education_orders_tenant_id_enrolment_request_id_fkey"
            columns: ["tenant_id", "enrolment_request_id"]
            isOneToOne: false
            referencedRelation: "course_enrolment_requests"
            referencedColumns: ["tenant_id", "id"]
          },
          {
            foreignKeyName: "education_orders_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "education_orders_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      education_partner_applications: {
        Row: {
          approval_reference: string | null
          approval_verified_at: string | null
          approval_verified_by: string | null
          country: string
          created_at: string
          documents_checklist: string | null
          id: string
          next_action: string | null
          next_action_at: string | null
          notes: string | null
          official_application_url: string | null
          organisation_name: string
          owner_id: string | null
          programme: string
          stage: string
          submitted_at: string | null
          tenant_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          approval_reference?: string | null
          approval_verified_at?: string | null
          approval_verified_by?: string | null
          country: string
          created_at?: string
          documents_checklist?: string | null
          id?: string
          next_action?: string | null
          next_action_at?: string | null
          notes?: string | null
          official_application_url?: string | null
          organisation_name: string
          owner_id?: string | null
          programme: string
          stage?: string
          submitted_at?: string | null
          tenant_id: string
          updated_at?: string
        }
        Update: {
          approval_reference?: string | null
          approval_verified_at?: string | null
          approval_verified_by?: string | null
          country?: string
          created_at?: string
          documents_checklist?: string | null
          id?: string
          next_action?: string | null
          next_action_at?: string | null
          notes?: string | null
          official_application_url?: string | null
          organisation_name?: string
          owner_id?: string | null
          programme?: string
          stage?: string
          submitted_at?: string | null
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "education_partner_applications_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "education_partner_applications_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      education_payment_allocations: {
        Row: {
          amount_pkr: number
          created_at: string
          due_at: string | null
          id: string
          order_id: string
          payer_organisation_id: string | null
          payer_type: string
          payer_user_id: string | null
          status: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          amount_pkr: number
          created_at?: string
          due_at?: string | null
          id?: string
          order_id: string
          payer_organisation_id?: string | null
          payer_type: string
          payer_user_id?: string | null
          status?: string
          tenant_id: string
        }
        Update: {
          amount_pkr?: number
          created_at?: string
          due_at?: string | null
          id?: string
          order_id?: string
          payer_organisation_id?: string | null
          payer_type?: string
          payer_user_id?: string | null
          status?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "education_payment_allocations_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "education_payment_allocations_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "education_payment_allocations_tenant_id_order_id_fkey"
            columns: ["tenant_id", "order_id"]
            isOneToOne: false
            referencedRelation: "education_orders"
            referencedColumns: ["tenant_id", "id"]
          },
        ]
      }
      education_payment_transactions: {
        Row: {
          allocation_id: string | null
          amount_pkr: number
          bank_reference: string | null
          currency: string
          id: string
          initiated_at: string
          metadata: NonNullable<Json>
          order_id: string
          payment_rail: string
          provider: string | null
          provider_reference: string | null
          settled_at: string | null
          status: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          allocation_id?: string | null
          amount_pkr: number
          bank_reference?: string | null
          currency?: string
          id?: string
          initiated_at?: string
          metadata?: NonNullable<Json>
          order_id: string
          payment_rail: string
          provider?: string | null
          provider_reference?: string | null
          settled_at?: string | null
          status?: string
          tenant_id: string
        }
        Update: {
          allocation_id?: string | null
          amount_pkr?: number
          bank_reference?: string | null
          currency?: string
          id?: string
          initiated_at?: string
          metadata?: NonNullable<Json>
          order_id?: string
          payment_rail?: string
          provider?: string | null
          provider_reference?: string | null
          settled_at?: string | null
          status?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "education_payment_transactions_tenant_id_allocation_id_fkey"
            columns: ["tenant_id", "allocation_id"]
            isOneToOne: false
            referencedRelation: "education_payment_allocations"
            referencedColumns: ["tenant_id", "id"]
          },
          {
            foreignKeyName: "education_payment_transactions_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "education_payment_transactions_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "education_payment_transactions_tenant_id_order_id_fkey"
            columns: ["tenant_id", "order_id"]
            isOneToOne: false
            referencedRelation: "education_orders"
            referencedColumns: ["tenant_id", "id"]
          },
        ]
      }
      education_staff_credentials: {
        Row: {
          created_at: string
          credential_name: string
          credential_number: string | null
          evidence_reference: string | null
          expires_on: string | null
          id: string
          issued_on: string | null
          provider_name: string
          staff_id: string
          status: string
          tenant_id: string
          updated_at: string
          verified_at: string | null
          verified_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          credential_name: string
          credential_number?: string | null
          evidence_reference?: string | null
          expires_on?: string | null
          id?: string
          issued_on?: string | null
          provider_name: string
          staff_id: string
          status?: string
          tenant_id: string
          updated_at?: string
          verified_at?: string | null
          verified_by?: string | null
        }
        Update: {
          created_at?: string
          credential_name?: string
          credential_number?: string | null
          evidence_reference?: string | null
          expires_on?: string | null
          id?: string
          issued_on?: string | null
          provider_name?: string
          staff_id?: string
          status?: string
          tenant_id?: string
          updated_at?: string
          verified_at?: string | null
          verified_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "education_staff_credentials_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "education_staff_credentials_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      emergency_muster_events: {
        Row: {
          ended_at: string | null
          event_type: string
          id: string
          started_at: string
          started_by: string
          status: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          ended_at?: string | null
          event_type: string
          id?: string
          started_at?: string
          started_by: string
          status?: string
          tenant_id: string
        }
        Update: {
          ended_at?: string | null
          event_type?: string
          id?: string
          started_at?: string
          started_by?: string
          status?: string
          tenant_id?: string
        }
        Relationships: []
      }
      emergency_muster_status: {
        Row: {
          confirmed_at: string | null
          confirmed_by: string | null
          expected_inside: boolean
          id: string
          muster_event_id: string
          muster_point: string | null
          person_key: string
          person_type: string
          status: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          confirmed_at?: string | null
          confirmed_by?: string | null
          expected_inside?: boolean
          id?: string
          muster_event_id: string
          muster_point?: string | null
          person_key: string
          person_type: string
          status?: string
          tenant_id: string
        }
        Update: {
          confirmed_at?: string | null
          confirmed_by?: string | null
          expected_inside?: boolean
          id?: string
          muster_event_id?: string
          muster_point?: string | null
          person_key?: string
          person_type?: string
          status?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "emergency_muster_status_muster_event_id_fkey"
            columns: ["muster_event_id"]
            isOneToOne: false
            referencedRelation: "emergency_muster_events"
            referencedColumns: ["id"]
          },
        ]
      }
      expenses: {
        Row: {
          agent_id: string | null
          agent_name: string | null
          amount: number
          approved_at: string | null
          approved_by: string | null
          category: Database["public"]["Enums"]["expense_category"]
          commission_percentage: number | null
          created_at: string
          created_by: string | null
          currency: string
          description: string
          expense_date: string
          id: string
          is_recurring: boolean
          is_reimbursable: boolean
          notes: string | null
          paid_by_name: string | null
          paid_by_user_id: string | null
          payment_method: Database["public"]["Enums"]["expense_payment_method"]
          payment_reference: string | null
          receipt_url: string | null
          recurring_frequency: string | null
          reimbursed_amount: number | null
          reimbursed_at: string | null
          reimbursed_by: string | null
          reimbursement_status: string | null
          rejection_reason: string | null
          related_invoice_id: string | null
          status: string
          student_id: string | null
          student_name: string | null
          subcategory: string | null
          tenant_id: string | null
          updated_at: string
          vendor_name: string | null
        }
        ComputedFields: never
        Insert: {
          agent_id?: string | null
          agent_name?: string | null
          amount?: number
          approved_at?: string | null
          approved_by?: string | null
          category?: Database["public"]["Enums"]["expense_category"]
          commission_percentage?: number | null
          created_at?: string
          created_by?: string | null
          currency?: string
          description: string
          expense_date?: string
          id?: string
          is_recurring?: boolean
          is_reimbursable?: boolean
          notes?: string | null
          paid_by_name?: string | null
          paid_by_user_id?: string | null
          payment_method?: Database["public"]["Enums"]["expense_payment_method"]
          payment_reference?: string | null
          receipt_url?: string | null
          recurring_frequency?: string | null
          reimbursed_amount?: number | null
          reimbursed_at?: string | null
          reimbursed_by?: string | null
          reimbursement_status?: string | null
          rejection_reason?: string | null
          related_invoice_id?: string | null
          status?: string
          student_id?: string | null
          student_name?: string | null
          subcategory?: string | null
          tenant_id?: string | null
          updated_at?: string
          vendor_name?: string | null
        }
        Update: {
          agent_id?: string | null
          agent_name?: string | null
          amount?: number
          approved_at?: string | null
          approved_by?: string | null
          category?: Database["public"]["Enums"]["expense_category"]
          commission_percentage?: number | null
          created_at?: string
          created_by?: string | null
          currency?: string
          description?: string
          expense_date?: string
          id?: string
          is_recurring?: boolean
          is_reimbursable?: boolean
          notes?: string | null
          paid_by_name?: string | null
          paid_by_user_id?: string | null
          payment_method?: Database["public"]["Enums"]["expense_payment_method"]
          payment_reference?: string | null
          receipt_url?: string | null
          recurring_frequency?: string | null
          reimbursed_amount?: number | null
          reimbursed_at?: string | null
          reimbursed_by?: string | null
          reimbursement_status?: string | null
          rejection_reason?: string | null
          related_invoice_id?: string | null
          status?: string
          student_id?: string | null
          student_name?: string | null
          subcategory?: string | null
          tenant_id?: string | null
          updated_at?: string
          vendor_name?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "expenses_related_invoice_id_fkey"
            columns: ["related_invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expenses_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expenses_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      forum_replies: {
        Row: {
          author_id: string
          author_name: string
          content: string
          created_at: string | null
          id: string
          is_solution: boolean | null
          moderation_status: string
          thread_id: string
          updated_at: string | null
          upvotes: number | null
        }
        ComputedFields: never
        Insert: {
          author_id: string
          author_name: string
          content: string
          created_at?: string | null
          id?: string
          is_solution?: boolean | null
          moderation_status?: string
          thread_id: string
          updated_at?: string | null
          upvotes?: number | null
        }
        Update: {
          author_id?: string
          author_name?: string
          content?: string
          created_at?: string | null
          id?: string
          is_solution?: boolean | null
          moderation_status?: string
          thread_id?: string
          updated_at?: string | null
          upvotes?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "forum_replies_thread_id_fkey"
            columns: ["thread_id"]
            isOneToOne: false
            referencedRelation: "forum_threads"
            referencedColumns: ["id"]
          },
        ]
      }
      forum_threads: {
        Row: {
          author_id: string
          author_name: string
          content: string
          created_at: string | null
          id: string
          is_locked: boolean | null
          is_pinned: boolean | null
          last_activity_at: string | null
          moderation_status: string
          module_id: string | null
          reply_count: number | null
          tenant_id: string
          title: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          author_id: string
          author_name: string
          content: string
          created_at?: string | null
          id?: string
          is_locked?: boolean | null
          is_pinned?: boolean | null
          last_activity_at?: string | null
          moderation_status?: string
          module_id?: string | null
          reply_count?: number | null
          tenant_id: string
          title: string
          updated_at?: string | null
        }
        Update: {
          author_id?: string
          author_name?: string
          content?: string
          created_at?: string | null
          id?: string
          is_locked?: boolean | null
          is_pinned?: boolean | null
          last_activity_at?: string | null
          moderation_status?: string
          module_id?: string | null
          reply_count?: number | null
          tenant_id?: string
          title?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "forum_threads_module_id_fkey"
            columns: ["module_id"]
            isOneToOne: false
            referencedRelation: "modules"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "forum_threads_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "forum_threads_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      funded_cohorts: {
        Row: {
          bid_id: string | null
          city: string | null
          cohort_reference: string
          course_id: string
          ends_on: string | null
          funding_type: string
          id: string
          outcome_rules: NonNullable<Json>
          sponsor_contribution_pkr: number
          starts_on: string | null
          status: string
          student_contribution_pkr: number
          target_students: number | null
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          bid_id?: string | null
          city?: string | null
          cohort_reference: string
          course_id: string
          ends_on?: string | null
          funding_type: string
          id?: string
          outcome_rules?: NonNullable<Json>
          sponsor_contribution_pkr?: number
          starts_on?: string | null
          status?: string
          student_contribution_pkr?: number
          target_students?: number | null
          tenant_id: string
        }
        Update: {
          bid_id?: string | null
          city?: string | null
          cohort_reference?: string
          course_id?: string
          ends_on?: string | null
          funding_type?: string
          id?: string
          outcome_rules?: NonNullable<Json>
          sponsor_contribution_pkr?: number
          starts_on?: string | null
          status?: string
          student_contribution_pkr?: number
          target_students?: number | null
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "funded_cohorts_tenant_id_bid_id_fkey"
            columns: ["tenant_id", "bid_id"]
            isOneToOne: false
            referencedRelation: "funding_bids"
            referencedColumns: ["tenant_id", "id"]
          },
          {
            foreignKeyName: "funded_cohorts_tenant_id_course_id_fkey"
            columns: ["tenant_id", "course_id"]
            isOneToOne: false
            referencedRelation: "course_catalogue"
            referencedColumns: ["tenant_id", "id"]
          },
          {
            foreignKeyName: "funded_cohorts_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "funded_cohorts_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      funding_bids: {
        Row: {
          awarded_value_pkr: number | null
          bid_status: string
          created_at: string
          evidence_checklist: NonNullable<Json>
          id: string
          opportunity_id: string
          requested_value_pkr: number | null
          risks: NonNullable<Json>
          submission_reference: string | null
          submitted_at: string | null
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          awarded_value_pkr?: number | null
          bid_status?: string
          created_at?: string
          evidence_checklist?: NonNullable<Json>
          id?: string
          opportunity_id: string
          requested_value_pkr?: number | null
          risks?: NonNullable<Json>
          submission_reference?: string | null
          submitted_at?: string | null
          tenant_id: string
        }
        Update: {
          awarded_value_pkr?: number | null
          bid_status?: string
          created_at?: string
          evidence_checklist?: NonNullable<Json>
          id?: string
          opportunity_id?: string
          requested_value_pkr?: number | null
          risks?: NonNullable<Json>
          submission_reference?: string | null
          submitted_at?: string | null
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "funding_bids_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "funding_bids_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "funding_bids_tenant_id_opportunity_id_fkey"
            columns: ["tenant_id", "opportunity_id"]
            isOneToOne: false
            referencedRelation: "funding_opportunities"
            referencedColumns: ["tenant_id", "id"]
          },
        ]
      }
      funding_claims: {
        Row: {
          amount_pkr: number
          claim_type: string
          created_at: string
          evidence_pack_reference: string | null
          funded_cohort_id: string
          id: string
          paid_at: string | null
          qualifying_event: string | null
          status: string
          submitted_at: string | null
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          amount_pkr: number
          claim_type: string
          created_at?: string
          evidence_pack_reference?: string | null
          funded_cohort_id: string
          id?: string
          paid_at?: string | null
          qualifying_event?: string | null
          status?: string
          submitted_at?: string | null
          tenant_id: string
        }
        Update: {
          amount_pkr?: number
          claim_type?: string
          created_at?: string
          evidence_pack_reference?: string | null
          funded_cohort_id?: string
          id?: string
          paid_at?: string | null
          qualifying_event?: string | null
          status?: string
          submitted_at?: string | null
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "funding_claims_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "funding_claims_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "funding_claims_tenant_id_funded_cohort_id_fkey"
            columns: ["tenant_id", "funded_cohort_id"]
            isOneToOne: false
            referencedRelation: "funded_cohorts"
            referencedColumns: ["tenant_id", "id"]
          },
        ]
      }
      funding_opportunities: {
        Row: {
          closes_at: string | null
          created_at: string
          districts: string[] | null
          eligible_trades: string[] | null
          estimated_value_pkr: number | null
          funder_id: string
          funding_model: string
          id: string
          notes: string | null
          opens_at: string | null
          owner_id: string | null
          province: string | null
          reference: string | null
          source_url: string | null
          status: string
          target_groups: NonNullable<Json>
          tenant_id: string
          title: string
        }
        ComputedFields: never
        Insert: {
          closes_at?: string | null
          created_at?: string
          districts?: string[] | null
          eligible_trades?: string[] | null
          estimated_value_pkr?: number | null
          funder_id: string
          funding_model: string
          id?: string
          notes?: string | null
          opens_at?: string | null
          owner_id?: string | null
          province?: string | null
          reference?: string | null
          source_url?: string | null
          status?: string
          target_groups?: NonNullable<Json>
          tenant_id: string
          title: string
        }
        Update: {
          closes_at?: string | null
          created_at?: string
          districts?: string[] | null
          eligible_trades?: string[] | null
          estimated_value_pkr?: number | null
          funder_id?: string
          funding_model?: string
          id?: string
          notes?: string | null
          opens_at?: string | null
          owner_id?: string | null
          province?: string | null
          reference?: string | null
          source_url?: string | null
          status?: string
          target_groups?: NonNullable<Json>
          tenant_id?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "funding_opportunities_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "funding_opportunities_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "funding_opportunities_tenant_id_funder_id_fkey"
            columns: ["tenant_id", "funder_id"]
            isOneToOne: false
            referencedRelation: "funding_organisations"
            referencedColumns: ["tenant_id", "id"]
          },
        ]
      }
      funding_organisations: {
        Row: {
          active: boolean
          country: string
          created_at: string
          funder_type: string
          id: string
          name: string
          tenant_id: string
          website: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          country?: string
          created_at?: string
          funder_type: string
          id?: string
          name: string
          tenant_id: string
          website?: string | null
        }
        Update: {
          active?: boolean
          country?: string
          created_at?: string
          funder_type?: string
          id?: string
          name?: string
          tenant_id?: string
          website?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "funding_organisations_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "funding_organisations_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      gradebook_entries: {
        Row: {
          assessment_title: string
          assessment_type: string | null
          created_at: string | null
          feedback: string | null
          grade: number | null
          graded_at: string | null
          graded_by: string | null
          id: string
          max_grade: number | null
          module_id: string
          programme_id: string
          status: string | null
          student_id: string
          tenant_id: string
          updated_at: string | null
          weight: number | null
        }
        ComputedFields: never
        Insert: {
          assessment_title: string
          assessment_type?: string | null
          created_at?: string | null
          feedback?: string | null
          grade?: number | null
          graded_at?: string | null
          graded_by?: string | null
          id?: string
          max_grade?: number | null
          module_id: string
          programme_id: string
          status?: string | null
          student_id: string
          tenant_id: string
          updated_at?: string | null
          weight?: number | null
        }
        Update: {
          assessment_title?: string
          assessment_type?: string | null
          created_at?: string | null
          feedback?: string | null
          grade?: number | null
          graded_at?: string | null
          graded_by?: string | null
          id?: string
          max_grade?: number | null
          module_id?: string
          programme_id?: string
          status?: string | null
          student_id?: string
          tenant_id?: string
          updated_at?: string | null
          weight?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "gradebook_entries_module_id_fkey"
            columns: ["module_id"]
            isOneToOne: false
            referencedRelation: "modules"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "gradebook_entries_programme_id_fkey"
            columns: ["programme_id"]
            isOneToOne: false
            referencedRelation: "programmes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "gradebook_entries_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "gradebook_entries_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      health_records: {
        Row: {
          allergies: string[] | null
          blood_group: string | null
          created_at: string
          doctor_name: string | null
          doctor_phone: string | null
          emergency_contact_name: string | null
          emergency_contact_phone: string | null
          emergency_contact_relationship: string | null
          id: string
          insurance_number: string | null
          insurance_provider: string | null
          last_checkup_date: string | null
          medical_conditions: string[] | null
          medications: string[] | null
          notes: string | null
          student_id: string
          tenant_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          allergies?: string[] | null
          blood_group?: string | null
          created_at?: string
          doctor_name?: string | null
          doctor_phone?: string | null
          emergency_contact_name?: string | null
          emergency_contact_phone?: string | null
          emergency_contact_relationship?: string | null
          id?: string
          insurance_number?: string | null
          insurance_provider?: string | null
          last_checkup_date?: string | null
          medical_conditions?: string[] | null
          medications?: string[] | null
          notes?: string | null
          student_id: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          allergies?: string[] | null
          blood_group?: string | null
          created_at?: string
          doctor_name?: string | null
          doctor_phone?: string | null
          emergency_contact_name?: string | null
          emergency_contact_phone?: string | null
          emergency_contact_relationship?: string | null
          id?: string
          insurance_number?: string | null
          insurance_provider?: string | null
          last_checkup_date?: string | null
          medical_conditions?: string[] | null
          medications?: string[] | null
          notes?: string | null
          student_id?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "health_records_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "health_records_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      ielts_mock_rehearsals: {
        Row: {
          assessed_at: string | null
          assessed_by: string | null
          assigned_by: string
          created_at: string
          delivery: string
          id: string
          listening_correct: number | null
          listening_questions: number | null
          reading_correct: number | null
          reading_questions: number | null
          rehearsal_type: string
          scheduled_at: string
          speaking_observations: string | null
          status: string
          student_id: string
          tenant_id: string
          track: string
          tutor_next_steps: string | null
          updated_at: string
          writing_observations: string | null
        }
        ComputedFields: never
        Insert: {
          assessed_at?: string | null
          assessed_by?: string | null
          assigned_by: string
          created_at?: string
          delivery: string
          id?: string
          listening_correct?: number | null
          listening_questions?: number | null
          reading_correct?: number | null
          reading_questions?: number | null
          rehearsal_type: string
          scheduled_at: string
          speaking_observations?: string | null
          status?: string
          student_id: string
          tenant_id: string
          track: string
          tutor_next_steps?: string | null
          updated_at?: string
          writing_observations?: string | null
        }
        Update: {
          assessed_at?: string | null
          assessed_by?: string | null
          assigned_by?: string
          created_at?: string
          delivery?: string
          id?: string
          listening_correct?: number | null
          listening_questions?: number | null
          reading_correct?: number | null
          reading_questions?: number | null
          rehearsal_type?: string
          scheduled_at?: string
          speaking_observations?: string | null
          status?: string
          student_id?: string
          tenant_id?: string
          track?: string
          tutor_next_steps?: string | null
          updated_at?: string
          writing_observations?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ielts_mock_rehearsals_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ielts_mock_rehearsals_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      ielts_practice_submissions: {
        Row: {
          answer_text: string
          id: string
          reviewed_at: string | null
          reviewed_by: string | null
          skill: string
          student_id: string
          submitted_at: string
          teacher_band: number | null
          teacher_feedback: string | null
          tenant_id: string
          track: string
          unit_week: number
        }
        ComputedFields: never
        Insert: {
          answer_text: string
          id?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          skill: string
          student_id: string
          submitted_at?: string
          teacher_band?: number | null
          teacher_feedback?: string | null
          tenant_id: string
          track: string
          unit_week: number
        }
        Update: {
          answer_text?: string
          id?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          skill?: string
          student_id?: string
          submitted_at?: string
          teacher_band?: number | null
          teacher_feedback?: string | null
          tenant_id?: string
          track?: string
          unit_week?: number
        }
        Relationships: [
          {
            foreignKeyName: "ielts_practice_submissions_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ielts_practice_submissions_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      ielts_speaking_recordings: {
        Row: {
          consent_at: string
          created_at: string
          duration_seconds: number
          fluency_band: number | null
          grammar_band: number | null
          id: string
          lexical_band: number | null
          mime_type: string
          prompt_key: string
          pronunciation_band: number | null
          reviewed_at: string | null
          reviewed_by: string | null
          storage_path: string
          student_id: string
          teacher_feedback: string | null
          tenant_id: string
          track: string
        }
        ComputedFields: never
        Insert: {
          consent_at: string
          created_at?: string
          duration_seconds: number
          fluency_band?: number | null
          grammar_band?: number | null
          id?: string
          lexical_band?: number | null
          mime_type: string
          prompt_key: string
          pronunciation_band?: number | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          storage_path: string
          student_id: string
          teacher_feedback?: string | null
          tenant_id: string
          track: string
        }
        Update: {
          consent_at?: string
          created_at?: string
          duration_seconds?: number
          fluency_band?: number | null
          grammar_band?: number | null
          id?: string
          lexical_band?: number | null
          mime_type?: string
          prompt_key?: string
          pronunciation_band?: number | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          storage_path?: string
          student_id?: string
          teacher_feedback?: string | null
          tenant_id?: string
          track?: string
        }
        Relationships: [
          {
            foreignKeyName: "ielts_speaking_recordings_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ielts_speaking_recordings_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      ielts_study_plans: {
        Row: {
          id: string
          started_at: string
          student_id: string
          study_goal: string
          target_band: number
          tenant_id: string
          track: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          started_at?: string
          student_id: string
          study_goal?: string
          target_band?: number
          tenant_id: string
          track: string
          updated_at?: string
        }
        Update: {
          id?: string
          started_at?: string
          student_id?: string
          study_goal?: string
          target_band?: number
          tenant_id?: string
          track?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "ielts_study_plans_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ielts_study_plans_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      ielts_unit_completions: {
        Row: {
          completed_at: string
          id: string
          student_id: string
          tenant_id: string
          track: string
          unit_week: number
        }
        ComputedFields: never
        Insert: {
          completed_at?: string
          id?: string
          student_id: string
          tenant_id: string
          track: string
          unit_week: number
        }
        Update: {
          completed_at?: string
          id?: string
          student_id?: string
          tenant_id?: string
          track?: string
          unit_week?: number
        }
        Relationships: [
          {
            foreignKeyName: "ielts_unit_completions_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ielts_unit_completions_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      integrity_cases: {
        Row: {
          assigned_to: string | null
          created_at: string
          decided_at: string | null
          decided_by: string | null
          decision_reason: string | null
          human_decision: string | null
          id: string
          risk_level: string
          status: string
          submission_attempt_id: string
          summary: string | null
          tenant_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assigned_to?: string | null
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          decision_reason?: string | null
          human_decision?: string | null
          id?: string
          risk_level?: string
          status?: string
          submission_attempt_id: string
          summary?: string | null
          tenant_id: string
          updated_at?: string
        }
        Update: {
          assigned_to?: string | null
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          decision_reason?: string | null
          human_decision?: string | null
          id?: string
          risk_level?: string
          status?: string
          submission_attempt_id?: string
          summary?: string | null
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "integrity_cases_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "integrity_cases_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "integrity_cases_tenant_id_submission_attempt_id_fkey"
            columns: ["tenant_id", "submission_attempt_id"]
            isOneToOne: false
            referencedRelation: "submission_attempts"
            referencedColumns: ["tenant_id", "id"]
          },
        ]
      }
      integrity_evidence: {
        Row: {
          created_at: string
          evidence: NonNullable<Json>
          evidence_type: string
          id: string
          provider: string | null
          report_reference: string | null
          score: number | null
          severity: string
          submission_attempt_id: string
          summary: string | null
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          evidence?: NonNullable<Json>
          evidence_type: string
          id?: string
          provider?: string | null
          report_reference?: string | null
          score?: number | null
          severity?: string
          submission_attempt_id: string
          summary?: string | null
          tenant_id: string
        }
        Update: {
          created_at?: string
          evidence?: NonNullable<Json>
          evidence_type?: string
          id?: string
          provider?: string | null
          report_reference?: string | null
          score?: number | null
          severity?: string
          submission_attempt_id?: string
          summary?: string | null
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "integrity_evidence_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "integrity_evidence_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "integrity_evidence_tenant_id_submission_attempt_id_fkey"
            columns: ["tenant_id", "submission_attempt_id"]
            isOneToOne: false
            referencedRelation: "submission_attempts"
            referencedColumns: ["tenant_id", "id"]
          },
        ]
      }
      interactive_lab_ai_usage: {
        Row: {
          request_count: number
          usage_day: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          request_count?: number
          usage_day: string
          user_id: string
        }
        Update: {
          request_count?: number
          usage_day?: string
          user_id?: string
        }
        Relationships: []
      }
      interactive_lab_attempts: {
        Row: {
          activity_id: string
          audio_path: string | null
          content: string
          created_at: string
          feedback_at: string | null
          feedback_by: string | null
          id: string
          lab_kind: string
          passed: boolean | null
          result: NonNullable<Json>
          score: number | null
          session_id: string | null
          teacher_feedback: string | null
          tenant_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          activity_id: string
          audio_path?: string | null
          content?: string
          created_at?: string
          feedback_at?: string | null
          feedback_by?: string | null
          id?: string
          lab_kind: string
          passed?: boolean | null
          result?: NonNullable<Json>
          score?: number | null
          session_id?: string | null
          teacher_feedback?: string | null
          tenant_id: string
          user_id: string
        }
        Update: {
          activity_id?: string
          audio_path?: string | null
          content?: string
          created_at?: string
          feedback_at?: string | null
          feedback_by?: string | null
          id?: string
          lab_kind?: string
          passed?: boolean | null
          result?: NonNullable<Json>
          score?: number | null
          session_id?: string | null
          teacher_feedback?: string | null
          tenant_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "interactive_lab_attempts_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "interactive_lab_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      interactive_lab_participants: {
        Row: {
          current_activity: string | null
          display_name: string
          hand_raised: boolean
          id: string
          joined_at: string
          last_seen: string
          location: string
          session_id: string
          status: string
          tenant_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          current_activity?: string | null
          display_name?: string
          hand_raised?: boolean
          id?: string
          joined_at?: string
          last_seen?: string
          location?: string
          session_id: string
          status?: string
          tenant_id: string
          user_id: string
        }
        Update: {
          current_activity?: string | null
          display_name?: string
          hand_raised?: boolean
          id?: string
          joined_at?: string
          last_seen?: string
          location?: string
          session_id?: string
          status?: string
          tenant_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "interactive_lab_participants_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "interactive_lab_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      interactive_lab_sessions: {
        Row: {
          activity_id: string | null
          activity_revision: number
          broadcast: NonNullable<Json>
          created_at: string
          created_by: string
          ended_at: string | null
          id: string
          join_code: string
          kind: string
          locked: boolean
          status: string
          tenant_id: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          activity_id?: string | null
          activity_revision?: number
          broadcast?: NonNullable<Json>
          created_at?: string
          created_by: string
          ended_at?: string | null
          id?: string
          join_code: string
          kind: string
          locked?: boolean
          status?: string
          tenant_id: string
          title: string
          updated_at?: string
        }
        Update: {
          activity_id?: string | null
          activity_revision?: number
          broadcast?: NonNullable<Json>
          created_at?: string
          created_by?: string
          ended_at?: string | null
          id?: string
          join_code?: string
          kind?: string
          locked?: boolean
          status?: string
          tenant_id?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      international_education_partners: {
        Row: {
          accreditation_status: string
          agreement_signed_on: string | null
          countries: string[]
          created_at: string
          id: string
          last_reviewed_at: string | null
          name: string
          next_action: string | null
          next_action_at: string | null
          notes: string | null
          owner_id: string | null
          partner_kind: string
          relationship_status: string
          slug: string
          tenant_id: string
          updated_at: string
          website: string | null
        }
        ComputedFields: never
        Insert: {
          accreditation_status?: string
          agreement_signed_on?: string | null
          countries?: string[]
          created_at?: string
          id?: string
          last_reviewed_at?: string | null
          name: string
          next_action?: string | null
          next_action_at?: string | null
          notes?: string | null
          owner_id?: string | null
          partner_kind: string
          relationship_status?: string
          slug: string
          tenant_id: string
          updated_at?: string
          website?: string | null
        }
        Update: {
          accreditation_status?: string
          agreement_signed_on?: string | null
          countries?: string[]
          created_at?: string
          id?: string
          last_reviewed_at?: string | null
          name?: string
          next_action?: string | null
          next_action_at?: string | null
          notes?: string | null
          owner_id?: string | null
          partner_kind?: string
          relationship_status?: string
          slug?: string
          tenant_id?: string
          updated_at?: string
          website?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "international_education_partners_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "international_education_partners_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      international_partner_agreements: {
        Row: {
          agreement_type: string
          clawback_days: number | null
          commission_amount: number | null
          commission_basis: string | null
          commission_currency: string | null
          created_at: string
          document_id: string | null
          document_reference: string | null
          ends_on: string | null
          id: string
          notes: string | null
          partner_id: string
          starts_on: string | null
          status: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          agreement_type: string
          clawback_days?: number | null
          commission_amount?: number | null
          commission_basis?: string | null
          commission_currency?: string | null
          created_at?: string
          document_id?: string | null
          document_reference?: string | null
          ends_on?: string | null
          id?: string
          notes?: string | null
          partner_id: string
          starts_on?: string | null
          status?: string
          tenant_id: string
        }
        Update: {
          agreement_type?: string
          clawback_days?: number | null
          commission_amount?: number | null
          commission_basis?: string | null
          commission_currency?: string | null
          created_at?: string
          document_id?: string | null
          document_reference?: string | null
          ends_on?: string | null
          id?: string
          notes?: string | null
          partner_id?: string
          starts_on?: string | null
          status?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "agreement_document_tenant"
            columns: ["document_id", "tenant_id", "partner_id"]
            isOneToOne: false
            referencedRelation: "international_partner_documents"
            referencedColumns: ["id", "tenant_id", "partner_id"]
          },
          {
            foreignKeyName: "agreements_partner_tenant"
            columns: ["partner_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "international_education_partners"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "international_partner_agreements_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "international_partner_agreements_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      international_partner_audit: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          entity_id: string
          entity_table: string
          id: string
          new_status: string | null
          old_status: string | null
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          entity_id: string
          entity_table: string
          id?: string
          new_status?: string | null
          old_status?: string | null
          tenant_id: string
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          entity_id?: string
          entity_table?: string
          id?: string
          new_status?: string | null
          old_status?: string | null
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "international_partner_audit_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "international_partner_audit_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      international_partner_documents: {
        Row: {
          created_at: string
          id: string
          original_name: string
          partner_id: string
          storage_path: string
          tenant_id: string
          uploaded_by: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          original_name: string
          partner_id: string
          storage_path: string
          tenant_id: string
          uploaded_by: string
        }
        Update: {
          created_at?: string
          id?: string
          original_name?: string
          partner_id?: string
          storage_path?: string
          tenant_id?: string
          uploaded_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "international_partner_documents_partner_id_tenant_id_fkey"
            columns: ["partner_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "international_education_partners"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "international_partner_documents_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "international_partner_documents_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      international_partner_referrals: {
        Row: {
          created_at: string
          external_application_ref: string | null
          id: string
          international_application_id: string | null
          partner_id: string
          recipient_name: string
          route_id: string | null
          status: string
          student_consent_at: string | null
          student_id: string
          submitted_at: string | null
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          external_application_ref?: string | null
          id?: string
          international_application_id?: string | null
          partner_id: string
          recipient_name?: string
          route_id?: string | null
          status?: string
          student_consent_at?: string | null
          student_id: string
          submitted_at?: string | null
          tenant_id: string
        }
        Update: {
          created_at?: string
          external_application_ref?: string | null
          id?: string
          international_application_id?: string | null
          partner_id?: string
          recipient_name?: string
          route_id?: string | null
          status?: string
          student_consent_at?: string | null
          student_id?: string
          submitted_at?: string | null
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "international_partner_referrals_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "international_partner_referrals_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "referral_route_matches_partner"
            columns: ["route_id", "tenant_id", "partner_id"]
            isOneToOne: false
            referencedRelation: "international_pathway_routes"
            referencedColumns: ["id", "tenant_id", "partner_id"]
          },
          {
            foreignKeyName: "referrals_same_tenant_application"
            columns: ["international_application_id", "tenant_id", "student_id"]
            isOneToOne: false
            referencedRelation: "international_university_applications"
            referencedColumns: ["id", "tenant_id", "student_id"]
          },
          {
            foreignKeyName: "referrals_same_tenant_partner"
            columns: ["partner_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "international_education_partners"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "referrals_same_tenant_route"
            columns: ["route_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "international_pathway_routes"
            referencedColumns: ["id", "tenant_id"]
          },
        ]
      }
      international_pathway_routes: {
        Row: {
          awarding_body_id: string | null
          created_at: string
          destination_country: string
          destination_institution: string
          destination_programme: string
          english_requirements: string | null
          entry_stage: string | null
          evidence_reviewed_at: string | null
          evidence_url: string | null
          grade_requirements: string | null
          id: string
          notes: string | null
          partner_id: string
          pathway_type: string
          qualification_level: string | null
          qualification_name: string | null
          review_status: string
          route_name: string
          student_visible: boolean
          tenant_id: string
          updated_at: string
          verified_by: string | null
        }
        ComputedFields: never
        Insert: {
          awarding_body_id?: string | null
          created_at?: string
          destination_country: string
          destination_institution: string
          destination_programme: string
          english_requirements?: string | null
          entry_stage?: string | null
          evidence_reviewed_at?: string | null
          evidence_url?: string | null
          grade_requirements?: string | null
          id?: string
          notes?: string | null
          partner_id: string
          pathway_type?: string
          qualification_level?: string | null
          qualification_name?: string | null
          review_status?: string
          route_name: string
          student_visible?: boolean
          tenant_id: string
          updated_at?: string
          verified_by?: string | null
        }
        Update: {
          awarding_body_id?: string | null
          created_at?: string
          destination_country?: string
          destination_institution?: string
          destination_programme?: string
          english_requirements?: string | null
          entry_stage?: string | null
          evidence_reviewed_at?: string | null
          evidence_url?: string | null
          grade_requirements?: string | null
          id?: string
          notes?: string | null
          partner_id?: string
          pathway_type?: string
          qualification_level?: string | null
          qualification_name?: string | null
          review_status?: string
          route_name?: string
          student_visible?: boolean
          tenant_id?: string
          updated_at?: string
          verified_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "international_pathway_routes_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "international_pathway_routes_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "route_same_tenant_awarder"
            columns: ["awarding_body_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "international_education_partners"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "route_same_tenant_partner"
            columns: ["partner_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "international_education_partners"
            referencedColumns: ["id", "tenant_id"]
          },
        ]
      }
      international_service_enrolments: {
        Row: {
          assigned_by: string
          billing_mode: string
          created_at: string
          enquiry_id: string
          id: string
          service_type: string
          status: string
          student_id: string
          tenant_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assigned_by: string
          billing_mode: string
          created_at?: string
          enquiry_id: string
          id?: string
          service_type: string
          status?: string
          student_id: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          assigned_by?: string
          billing_mode?: string
          created_at?: string
          enquiry_id?: string
          id?: string
          service_type?: string
          status?: string
          student_id?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "international_service_enrolments_enquiry_id_tenant_id_fkey"
            columns: ["enquiry_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "applications"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "international_service_enrolments_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "international_service_enrolments_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      international_support_tasks: {
        Row: {
          application_id: string
          completed_at: string | null
          created_at: string
          due_at: string | null
          id: string
          notes: string | null
          owner_id: string | null
          status: string
          task_type: string
          tenant_id: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          application_id: string
          completed_at?: string | null
          created_at?: string
          due_at?: string | null
          id?: string
          notes?: string | null
          owner_id?: string | null
          status?: string
          task_type: string
          tenant_id: string
          title: string
          updated_at?: string
        }
        Update: {
          application_id?: string
          completed_at?: string | null
          created_at?: string
          due_at?: string | null
          id?: string
          notes?: string | null
          owner_id?: string | null
          status?: string
          task_type?: string
          tenant_id?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "international_support_tasks_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "international_university_applications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "support_same_tenant_application"
            columns: ["application_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "international_university_applications"
            referencedColumns: ["id", "tenant_id"]
          },
        ]
      }
      international_university_applications: {
        Row: {
          accommodation_status: string
          arrival_support_status: string
          commission_currency: string | null
          commission_expected: number | null
          commission_status: string
          counsellor_id: string | null
          created_at: string
          currency: string | null
          destination_country: string
          documents: NonNullable<Json>
          id: string
          intake: string | null
          offer_reference: string | null
          offer_type: string | null
          predeparture_status: string
          programme: string
          status: string
          student_id: string
          tenant_id: string
          tuition_fee: number | null
          university_organisation_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          accommodation_status?: string
          arrival_support_status?: string
          commission_currency?: string | null
          commission_expected?: number | null
          commission_status?: string
          counsellor_id?: string | null
          created_at?: string
          currency?: string | null
          destination_country: string
          documents?: NonNullable<Json>
          id?: string
          intake?: string | null
          offer_reference?: string | null
          offer_type?: string | null
          predeparture_status?: string
          programme: string
          status?: string
          student_id: string
          tenant_id: string
          tuition_fee?: number | null
          university_organisation_id: string
          updated_at?: string
        }
        Update: {
          accommodation_status?: string
          arrival_support_status?: string
          commission_currency?: string | null
          commission_expected?: number | null
          commission_status?: string
          counsellor_id?: string | null
          created_at?: string
          currency?: string | null
          destination_country?: string
          documents?: NonNullable<Json>
          id?: string
          intake?: string | null
          offer_reference?: string | null
          offer_type?: string | null
          predeparture_status?: string
          programme?: string
          status?: string
          student_id?: string
          tenant_id?: string
          tuition_fee?: number | null
          university_organisation_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "international_university_applic_university_organisation_id_fkey"
            columns: ["university_organisation_id"]
            isOneToOne: false
            referencedRelation: "career_organisations"
            referencedColumns: ["id"]
          },
        ]
      }
      invoices: {
        Row: {
          amount: number
          created_at: string
          due_date: string | null
          funding_note: string
          id: string
          instalments: number | null
          issued_date: string
          paid: number
          sponsor_amount: number
          sponsor_due_on: string | null
          sponsor_name: string
          sponsor_paid: number
          sponsor_reference: string
          status: Database["public"]["Enums"]["invoice_status"]
          student_id: string | null
          student_name: string
          tenant_id: string | null
          type: Database["public"]["Enums"]["invoice_type"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount?: number
          created_at?: string
          due_date?: string | null
          funding_note?: string
          id?: string
          instalments?: number | null
          issued_date?: string
          paid?: number
          sponsor_amount?: number
          sponsor_due_on?: string | null
          sponsor_name?: string
          sponsor_paid?: number
          sponsor_reference?: string
          status?: Database["public"]["Enums"]["invoice_status"]
          student_id?: string | null
          student_name: string
          tenant_id?: string | null
          type?: Database["public"]["Enums"]["invoice_type"]
          updated_at?: string
        }
        Update: {
          amount?: number
          created_at?: string
          due_date?: string | null
          funding_note?: string
          id?: string
          instalments?: number | null
          issued_date?: string
          paid?: number
          sponsor_amount?: number
          sponsor_due_on?: string | null
          sponsor_name?: string
          sponsor_paid?: number
          sponsor_reference?: string
          status?: Database["public"]["Enums"]["invoice_status"]
          student_id?: string | null
          student_name?: string
          tenant_id?: string | null
          type?: Database["public"]["Enums"]["invoice_type"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "invoices_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      job_listings: {
        Row: {
          company: string
          created_at: string
          deadline: string | null
          description: string | null
          id: string
          location: string
          salary: string | null
          status: string
          tenant_id: string | null
          title: string
          type: string
          updated_at: string
          url: string | null
        }
        ComputedFields: never
        Insert: {
          company: string
          created_at?: string
          deadline?: string | null
          description?: string | null
          id?: string
          location: string
          salary?: string | null
          status?: string
          tenant_id?: string | null
          title: string
          type?: string
          updated_at?: string
          url?: string | null
        }
        Update: {
          company?: string
          created_at?: string
          deadline?: string | null
          description?: string | null
          id?: string
          location?: string
          salary?: string | null
          status?: string
          tenant_id?: string | null
          title?: string
          type?: string
          updated_at?: string
          url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "job_listings_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "job_listings_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      kyc_documents: {
        Row: {
          created_at: string
          document_type: string
          expiry_date: string | null
          file_name: string | null
          file_url: string | null
          id: string
          metadata: Json | null
          rejection_reason: string | null
          status: string
          tenant_id: string | null
          updated_at: string
          user_id: string
          verified_at: string | null
          verified_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          document_type: string
          expiry_date?: string | null
          file_name?: string | null
          file_url?: string | null
          id?: string
          metadata?: Json | null
          rejection_reason?: string | null
          status?: string
          tenant_id?: string | null
          updated_at?: string
          user_id: string
          verified_at?: string | null
          verified_by?: string | null
        }
        Update: {
          created_at?: string
          document_type?: string
          expiry_date?: string | null
          file_name?: string | null
          file_url?: string | null
          id?: string
          metadata?: Json | null
          rejection_reason?: string | null
          status?: string
          tenant_id?: string | null
          updated_at?: string
          user_id?: string
          verified_at?: string | null
          verified_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "kyc_documents_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kyc_documents_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      lab_class_runs: {
        Row: {
          cohort_reference: string
          created_at: string
          ends_at: string | null
          id: string
          lead_instructor_id: string
          live_class_session_id: string | null
          max_concurrent: number
          starts_at: string | null
          status: string
          ta_user_ids: string[]
          template_id: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          cohort_reference: string
          created_at?: string
          ends_at?: string | null
          id?: string
          lead_instructor_id: string
          live_class_session_id?: string | null
          max_concurrent?: number
          starts_at?: string | null
          status?: string
          ta_user_ids?: string[]
          template_id: string
          tenant_id: string
        }
        Update: {
          cohort_reference?: string
          created_at?: string
          ends_at?: string | null
          id?: string
          lead_instructor_id?: string
          live_class_session_id?: string | null
          max_concurrent?: number
          starts_at?: string | null
          status?: string
          ta_user_ids?: string[]
          template_id?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "lab_class_runs_live_class_session_id_fkey"
            columns: ["live_class_session_id"]
            isOneToOne: false
            referencedRelation: "live_class_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lab_class_runs_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "lab_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      lab_evidence: {
        Row: {
          captured_at: string
          evidence_reference: string | null
          evidence_type: string
          id: string
          session_id: string
          signed_off_at: string | null
          signed_off_by: string | null
          task_id: string | null
          tenant_id: string
          verification: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          captured_at?: string
          evidence_reference?: string | null
          evidence_type: string
          id?: string
          session_id: string
          signed_off_at?: string | null
          signed_off_by?: string | null
          task_id?: string | null
          tenant_id: string
          verification?: NonNullable<Json>
        }
        Update: {
          captured_at?: string
          evidence_reference?: string | null
          evidence_type?: string
          id?: string
          session_id?: string
          signed_off_at?: string | null
          signed_off_by?: string | null
          task_id?: string | null
          tenant_id?: string
          verification?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "lab_evidence_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "lab_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lab_evidence_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "lab_tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      lab_help_requests: {
        Row: {
          claimed_at: string | null
          claimed_by: string | null
          id: string
          message: string | null
          priority: string
          requested_at: string
          resolved_at: string | null
          session_id: string
          status: string
          student_id: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          claimed_at?: string | null
          claimed_by?: string | null
          id?: string
          message?: string | null
          priority?: string
          requested_at?: string
          resolved_at?: string | null
          session_id: string
          status?: string
          student_id: string
          tenant_id: string
        }
        Update: {
          claimed_at?: string | null
          claimed_by?: string | null
          id?: string
          message?: string | null
          priority?: string
          requested_at?: string
          resolved_at?: string | null
          session_id?: string
          status?: string
          student_id?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "lab_help_requests_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "lab_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      lab_instructor_access: {
        Row: {
          ended_at: string | null
          id: string
          instructor_id: string
          metadata: NonNullable<Json>
          mode: string
          reason: string
          session_id: string
          started_at: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          ended_at?: string | null
          id?: string
          instructor_id: string
          metadata?: NonNullable<Json>
          mode: string
          reason: string
          session_id: string
          started_at?: string
          tenant_id: string
        }
        Update: {
          ended_at?: string | null
          id?: string
          instructor_id?: string
          metadata?: NonNullable<Json>
          mode?: string
          reason?: string
          session_id?: string
          started_at?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "lab_instructor_access_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "lab_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      lab_provider_configs: {
        Row: {
          budget_currency: string
          budget_monthly: number | null
          capabilities: NonNullable<Json>
          credential_status: string
          display_name: string
          enabled: boolean
          hard_stop_minutes: number
          id: string
          idle_shutdown_minutes: number
          max_concurrent: number
          metadata: NonNullable<Json>
          provider: string
          tenant_id: string
          verified_at: string | null
        }
        ComputedFields: never
        Insert: {
          budget_currency?: string
          budget_monthly?: number | null
          capabilities?: NonNullable<Json>
          credential_status?: string
          display_name: string
          enabled?: boolean
          hard_stop_minutes?: number
          id?: string
          idle_shutdown_minutes?: number
          max_concurrent?: number
          metadata?: NonNullable<Json>
          provider: string
          tenant_id: string
          verified_at?: string | null
        }
        Update: {
          budget_currency?: string
          budget_monthly?: number | null
          capabilities?: NonNullable<Json>
          credential_status?: string
          display_name?: string
          enabled?: boolean
          hard_stop_minutes?: number
          id?: string
          idle_shutdown_minutes?: number
          max_concurrent?: number
          metadata?: NonNullable<Json>
          provider?: string
          tenant_id?: string
          verified_at?: string | null
        }
        Relationships: []
      }
      lab_screen_shares: {
        Row: {
          ended_at: string | null
          id: string
          is_active: boolean
          lab_session_id: string
          started_at: string
          user_id: string
          user_name: string
          user_role: string
        }
        ComputedFields: never
        Insert: {
          ended_at?: string | null
          id?: string
          is_active?: boolean
          lab_session_id: string
          started_at?: string
          user_id: string
          user_name: string
          user_role?: string
        }
        Update: {
          ended_at?: string | null
          id?: string
          is_active?: boolean
          lab_session_id?: string
          started_at?: string
          user_id?: string
          user_name?: string
          user_role?: string
        }
        Relationships: [
          {
            foreignKeyName: "lab_screen_shares_lab_session_id_fkey"
            columns: ["lab_session_id"]
            isOneToOne: false
            referencedRelation: "lab_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      lab_sessions: {
        Row: {
          attempt_no: number
          broker_ready_at: string | null
          class_run_id: string | null
          classroom_session_id: string | null
          cohort_reference: string | null
          created_at: string
          description: string | null
          ended_at: string | null
          estimated_cost: number
          expires_at: string | null
          id: string
          idle_shutdown_minutes: number
          is_lab_mode: boolean
          last_activity_at: string | null
          launch_mode: string | null
          lecturer_id: string
          minutes_used: number
          module_id: string | null
          offering_id: string | null
          provider_session_id: string | null
          scheduled_at: string | null
          started_at: string | null
          status: string
          stop_requested_at: string | null
          student_id: string | null
          template_id: string | null
          tenant_id: string
          title: string
          updated_at: string
          workspace_reference: string | null
        }
        ComputedFields: never
        Insert: {
          attempt_no?: number
          broker_ready_at?: string | null
          class_run_id?: string | null
          classroom_session_id?: string | null
          cohort_reference?: string | null
          created_at?: string
          description?: string | null
          ended_at?: string | null
          estimated_cost?: number
          expires_at?: string | null
          id?: string
          idle_shutdown_minutes?: number
          is_lab_mode?: boolean
          last_activity_at?: string | null
          launch_mode?: string | null
          lecturer_id: string
          minutes_used?: number
          module_id?: string | null
          offering_id?: string | null
          provider_session_id?: string | null
          scheduled_at?: string | null
          started_at?: string | null
          status?: string
          stop_requested_at?: string | null
          student_id?: string | null
          template_id?: string | null
          tenant_id: string
          title?: string
          updated_at?: string
          workspace_reference?: string | null
        }
        Update: {
          attempt_no?: number
          broker_ready_at?: string | null
          class_run_id?: string | null
          classroom_session_id?: string | null
          cohort_reference?: string | null
          created_at?: string
          description?: string | null
          ended_at?: string | null
          estimated_cost?: number
          expires_at?: string | null
          id?: string
          idle_shutdown_minutes?: number
          is_lab_mode?: boolean
          last_activity_at?: string | null
          launch_mode?: string | null
          lecturer_id?: string
          minutes_used?: number
          module_id?: string | null
          offering_id?: string | null
          provider_session_id?: string | null
          scheduled_at?: string | null
          started_at?: string | null
          status?: string
          stop_requested_at?: string | null
          student_id?: string | null
          template_id?: string | null
          tenant_id?: string
          title?: string
          updated_at?: string
          workspace_reference?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "lab_sessions_class_run_id_fkey"
            columns: ["class_run_id"]
            isOneToOne: false
            referencedRelation: "lab_class_runs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lab_sessions_classroom_session_id_fkey"
            columns: ["classroom_session_id"]
            isOneToOne: false
            referencedRelation: "classroom_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lab_sessions_module_id_fkey"
            columns: ["module_id"]
            isOneToOne: false
            referencedRelation: "modules"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lab_sessions_offering_id_fkey"
            columns: ["offering_id"]
            isOneToOne: false
            referencedRelation: "lms_lab_offerings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lab_sessions_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "lab_templates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lab_sessions_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lab_sessions_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      lab_task_progress: {
        Row: {
          attempts: number
          completed_at: string | null
          id: string
          session_id: string
          status: string
          task_id: string
          tenant_id: string
          verification_result: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          completed_at?: string | null
          id?: string
          session_id: string
          status?: string
          task_id: string
          tenant_id: string
          verification_result?: NonNullable<Json>
        }
        Update: {
          attempts?: number
          completed_at?: string | null
          id?: string
          session_id?: string
          status?: string
          task_id?: string
          tenant_id?: string
          verification_result?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "lab_task_progress_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "lab_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lab_task_progress_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "lab_tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      lab_tasks: {
        Row: {
          coding_language: string | null
          execution_mode: string
          exercise_kind: string
          id: string
          instructions: string | null
          points: number
          sequence_no: number
          starter_code: string | null
          template_id: string
          tenant_id: string
          title: string
          verification_config: NonNullable<Json>
          verification_type: string
        }
        ComputedFields: never
        Insert: {
          coding_language?: string | null
          execution_mode?: string
          exercise_kind?: string
          id?: string
          instructions?: string | null
          points?: number
          sequence_no: number
          starter_code?: string | null
          template_id: string
          tenant_id: string
          title: string
          verification_config?: NonNullable<Json>
          verification_type?: string
        }
        Update: {
          coding_language?: string | null
          execution_mode?: string
          exercise_kind?: string
          id?: string
          instructions?: string | null
          points?: number
          sequence_no?: number
          starter_code?: string | null
          template_id?: string
          tenant_id?: string
          title?: string
          verification_config?: NonNullable<Json>
          verification_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "lab_tasks_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "lab_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      lab_templates: {
        Row: {
          access_mode: string
          active: boolean
          created_by: string | null
          duration_minutes: number
          environment_reference: string | null
          estimated_cost_gbp: number
          id: string
          instructor_assist: boolean
          instructor_observe: boolean
          learning_outcomes: string | null
          max_attempts: number
          module_id: string | null
          preparation_notes: string | null
          provider: string
          published: boolean
          tenant_id: string
          title: string
        }
        ComputedFields: never
        Insert: {
          access_mode?: string
          active?: boolean
          created_by?: string | null
          duration_minutes?: number
          environment_reference?: string | null
          estimated_cost_gbp?: number
          id?: string
          instructor_assist?: boolean
          instructor_observe?: boolean
          learning_outcomes?: string | null
          max_attempts?: number
          module_id?: string | null
          preparation_notes?: string | null
          provider: string
          published?: boolean
          tenant_id: string
          title: string
        }
        Update: {
          access_mode?: string
          active?: boolean
          created_by?: string | null
          duration_minutes?: number
          environment_reference?: string | null
          estimated_cost_gbp?: number
          id?: string
          instructor_assist?: boolean
          instructor_observe?: boolean
          learning_outcomes?: string | null
          max_attempts?: number
          module_id?: string | null
          preparation_notes?: string | null
          provider?: string
          published?: boolean
          tenant_id?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "lab_templates_module_id_fkey"
            columns: ["module_id"]
            isOneToOne: false
            referencedRelation: "modules"
            referencedColumns: ["id"]
          },
        ]
      }
      lab_vms: {
        Row: {
          allocated_at: string
          connection_url: string | null
          created_at: string
          id: string
          instance_id: string | null
          instance_type: string | null
          ip_address: string | null
          lab_session_id: string | null
          last_accessed_at: string | null
          os_type: string
          specs: Json | null
          student_id: string
          tenant_id: string
          updated_at: string
          vm_name: string
          vm_status: string
          workspace_id: string | null
        }
        ComputedFields: never
        Insert: {
          allocated_at?: string
          connection_url?: string | null
          created_at?: string
          id?: string
          instance_id?: string | null
          instance_type?: string | null
          ip_address?: string | null
          lab_session_id?: string | null
          last_accessed_at?: string | null
          os_type?: string
          specs?: Json | null
          student_id: string
          tenant_id: string
          updated_at?: string
          vm_name: string
          vm_status?: string
          workspace_id?: string | null
        }
        Update: {
          allocated_at?: string
          connection_url?: string | null
          created_at?: string
          id?: string
          instance_id?: string | null
          instance_type?: string | null
          ip_address?: string | null
          lab_session_id?: string | null
          last_accessed_at?: string | null
          os_type?: string
          specs?: Json | null
          student_id?: string
          tenant_id?: string
          updated_at?: string
          vm_name?: string
          vm_status?: string
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "lab_vms_lab_session_id_fkey"
            columns: ["lab_session_id"]
            isOneToOne: false
            referencedRelation: "lab_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lab_vms_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lab_vms_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      leave_requests: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          created_at: string
          days_count: number
          end_date: string
          id: string
          leave_type: string
          reason: string | null
          rejection_reason: string | null
          start_date: string
          status: string
          tenant_id: string
          updated_at: string
          user_id: string
          user_name: string
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          days_count?: number
          end_date: string
          id?: string
          leave_type?: string
          reason?: string | null
          rejection_reason?: string | null
          start_date: string
          status?: string
          tenant_id: string
          updated_at?: string
          user_id: string
          user_name: string
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          days_count?: number
          end_date?: string
          id?: string
          leave_type?: string
          reason?: string | null
          rejection_reason?: string | null
          start_date?: string
          status?: string
          tenant_id?: string
          updated_at?: string
          user_id?: string
          user_name?: string
        }
        Relationships: [
          {
            foreignKeyName: "leave_requests_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leave_requests_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      lecture_reminders: {
        Row: {
          id: string
          lecture_date: string
          reminder_type: string
          scheduled_lecture_id: string
          sent_at: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          lecture_date: string
          reminder_type: string
          scheduled_lecture_id: string
          sent_at?: string
        }
        Update: {
          id?: string
          lecture_date?: string
          reminder_type?: string
          scheduled_lecture_id?: string
          sent_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "lecture_reminders_scheduled_lecture_id_fkey"
            columns: ["scheduled_lecture_id"]
            isOneToOne: false
            referencedRelation: "scheduled_lectures"
            referencedColumns: ["id"]
          },
        ]
      }
      lesson_ai_packs: {
        Row: {
          glossary: NonNullable<Json>
          id: string
          key_concepts: NonNullable<Json>
          quiz: NonNullable<Json>
          reviewed_at: string | null
          reviewed_by: string | null
          revision_questions: NonNullable<Json>
          session_id: string
          source_artifact_ids: string[]
          status: string
          summary: string | null
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          glossary?: NonNullable<Json>
          id?: string
          key_concepts?: NonNullable<Json>
          quiz?: NonNullable<Json>
          reviewed_at?: string | null
          reviewed_by?: string | null
          revision_questions?: NonNullable<Json>
          session_id: string
          source_artifact_ids?: string[]
          status?: string
          summary?: string | null
          tenant_id: string
        }
        Update: {
          glossary?: NonNullable<Json>
          id?: string
          key_concepts?: NonNullable<Json>
          quiz?: NonNullable<Json>
          reviewed_at?: string | null
          reviewed_by?: string | null
          revision_questions?: NonNullable<Json>
          session_id?: string
          source_artifact_ids?: string[]
          status?: string
          summary?: string | null
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "lesson_ai_packs_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: true
            referencedRelation: "live_class_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      lesson_plans: {
        Row: {
          activities: string | null
          assessment_method: string | null
          created_at: string
          duration_minutes: number
          homework: string | null
          id: string
          lecturer_id: string
          module_id: string | null
          notes: string | null
          objectives: string[] | null
          resources: string | null
          session_date: string
          status: string
          tenant_id: string
          title: string
          topics: string[] | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          activities?: string | null
          assessment_method?: string | null
          created_at?: string
          duration_minutes?: number
          homework?: string | null
          id?: string
          lecturer_id: string
          module_id?: string | null
          notes?: string | null
          objectives?: string[] | null
          resources?: string | null
          session_date: string
          status?: string
          tenant_id: string
          title: string
          topics?: string[] | null
          updated_at?: string
        }
        Update: {
          activities?: string | null
          assessment_method?: string | null
          created_at?: string
          duration_minutes?: number
          homework?: string | null
          id?: string
          lecturer_id?: string
          module_id?: string | null
          notes?: string | null
          objectives?: string[] | null
          resources?: string | null
          session_date?: string
          status?: string
          tenant_id?: string
          title?: string
          topics?: string[] | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "lesson_plans_module_id_fkey"
            columns: ["module_id"]
            isOneToOne: false
            referencedRelation: "modules"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lesson_plans_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lesson_plans_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      lesson_whiteboard_operations: {
        Row: {
          actor_id: string
          board_id: string
          created_at: string
          id: string
          operation: NonNullable<Json>
          sequence: number
          session_id: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          actor_id: string
          board_id: string
          created_at?: string
          id?: string
          operation: NonNullable<Json>
          sequence: number
          session_id: string
          tenant_id: string
        }
        Update: {
          actor_id?: string
          board_id?: string
          created_at?: string
          id?: string
          operation?: NonNullable<Json>
          sequence?: number
          session_id?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "lesson_whiteboard_operations_board_id_fkey"
            columns: ["board_id"]
            isOneToOne: false
            referencedRelation: "lesson_whiteboards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lesson_whiteboard_operations_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "live_class_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      lesson_whiteboard_snapshots: {
        Row: {
          board_id: string
          created_at: string
          created_by: string
          session_id: string
          shapes: NonNullable<Json>
          tenant_id: string
          through_sequence: number
        }
        ComputedFields: never
        Insert: {
          board_id: string
          created_at?: string
          created_by: string
          session_id: string
          shapes: NonNullable<Json>
          tenant_id: string
          through_sequence: number
        }
        Update: {
          board_id?: string
          created_at?: string
          created_by?: string
          session_id?: string
          shapes?: NonNullable<Json>
          tenant_id?: string
          through_sequence?: number
        }
        Relationships: [
          {
            foreignKeyName: "lesson_whiteboard_snapshots_board_id_fkey"
            columns: ["board_id"]
            isOneToOne: false
            referencedRelation: "lesson_whiteboards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lesson_whiteboard_snapshots_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "live_class_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      lesson_whiteboard_view_receipts: {
        Row: {
          board_id: string
          first_opened_at: string
          last_opened_at: string
          session_id: string
          tenant_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          board_id: string
          first_opened_at?: string
          last_opened_at?: string
          session_id: string
          tenant_id: string
          user_id: string
        }
        Update: {
          board_id?: string
          first_opened_at?: string
          last_opened_at?: string
          session_id?: string
          tenant_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "lesson_whiteboard_view_receipts_board_id_fkey"
            columns: ["board_id"]
            isOneToOne: false
            referencedRelation: "lesson_whiteboards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lesson_whiteboard_view_receipts_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "live_class_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      lesson_whiteboards: {
        Row: {
          content_reference: string | null
          created_at: string
          current_sequence: number
          id: string
          locked_after_class: boolean
          microsoft_whiteboard_reference: string | null
          module_id: string | null
          prepared_by: string | null
          session_id: string | null
          template: string
          tenant_id: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          content_reference?: string | null
          created_at?: string
          current_sequence?: number
          id?: string
          locked_after_class?: boolean
          microsoft_whiteboard_reference?: string | null
          module_id?: string | null
          prepared_by?: string | null
          session_id?: string | null
          template?: string
          tenant_id: string
          title: string
          updated_at?: string
        }
        Update: {
          content_reference?: string | null
          created_at?: string
          current_sequence?: number
          id?: string
          locked_after_class?: boolean
          microsoft_whiteboard_reference?: string | null
          module_id?: string | null
          prepared_by?: string | null
          session_id?: string | null
          template?: string
          tenant_id?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "lesson_whiteboards_module_id_fkey"
            columns: ["module_id"]
            isOneToOne: false
            referencedRelation: "modules"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lesson_whiteboards_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "live_class_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      live_class_artifacts: {
        Row: {
          artifact_type: string
          available_at: string | null
          created_at: string
          id: string
          metadata: NonNullable<Json>
          provider_reference: string | null
          publication_status: string
          session_id: string
          storage_reference: string | null
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          artifact_type: string
          available_at?: string | null
          created_at?: string
          id?: string
          metadata?: NonNullable<Json>
          provider_reference?: string | null
          publication_status?: string
          session_id: string
          storage_reference?: string | null
          tenant_id: string
        }
        Update: {
          artifact_type?: string
          available_at?: string | null
          created_at?: string
          id?: string
          metadata?: NonNullable<Json>
          provider_reference?: string | null
          publication_status?: string
          session_id?: string
          storage_reference?: string | null
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "live_class_artifacts_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "live_class_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      live_class_attendance: {
        Row: {
          attendance_minutes: number
          engagement: NonNullable<Json>
          id: string
          joined_at: string | null
          left_at: string | null
          provider_participant_id: string | null
          session_id: string
          student_id: string | null
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          attendance_minutes?: number
          engagement?: NonNullable<Json>
          id?: string
          joined_at?: string | null
          left_at?: string | null
          provider_participant_id?: string | null
          session_id: string
          student_id?: string | null
          tenant_id: string
        }
        Update: {
          attendance_minutes?: number
          engagement?: NonNullable<Json>
          id?: string
          joined_at?: string | null
          left_at?: string | null
          provider_participant_id?: string | null
          session_id?: string
          student_id?: string | null
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "live_class_attendance_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "live_class_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      live_class_hand_requests: {
        Row: {
          raised_at: string
          responded_at: string | null
          responded_by: string | null
          session_id: string
          status: string
          student_id: string
          tenant_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          raised_at?: string
          responded_at?: string | null
          responded_by?: string | null
          session_id: string
          status?: string
          student_id: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          raised_at?: string
          responded_at?: string | null
          responded_by?: string | null
          session_id?: string
          status?: string
          student_id?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "live_class_hand_requests_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "live_class_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      live_class_invitations: {
        Row: {
          attendance_mode: string
          created_at: string
          expires_at: string | null
          id: string
          invited_by: string
          session_id: string
          status: string
          tenant_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          attendance_mode?: string
          created_at?: string
          expires_at?: string | null
          id?: string
          invited_by: string
          session_id: string
          status?: string
          tenant_id: string
          user_id: string
        }
        Update: {
          attendance_mode?: string
          created_at?: string
          expires_at?: string | null
          id?: string
          invited_by?: string
          session_id?: string
          status?: string
          tenant_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "live_class_invitations_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "live_class_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      live_class_moderation_events: {
        Row: {
          created_at: string
          event_type: string
          id: string
          metadata: NonNullable<Json>
          moderator_user_id: string
          notes: string | null
          session_id: string
          student_id: string | null
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_type: string
          id?: string
          metadata?: NonNullable<Json>
          moderator_user_id: string
          notes?: string | null
          session_id: string
          student_id?: string | null
          tenant_id: string
        }
        Update: {
          created_at?: string
          event_type?: string
          id?: string
          metadata?: NonNullable<Json>
          moderator_user_id?: string
          notes?: string | null
          session_id?: string
          student_id?: string | null
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "live_class_moderation_events_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "live_class_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      live_class_published_answers: {
        Row: {
          answer_text: string
          id: string
          published_at: string
          published_by: string
          question_text: string
          session_id: string
          source_question_id: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          answer_text: string
          id?: string
          published_at?: string
          published_by: string
          question_text: string
          session_id: string
          source_question_id: string
          tenant_id: string
        }
        Update: {
          answer_text?: string
          id?: string
          published_at?: string
          published_by?: string
          question_text?: string
          session_id?: string
          source_question_id?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "live_class_published_answers_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "live_class_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "live_class_published_answers_source_question_id_fkey"
            columns: ["source_question_id"]
            isOneToOne: true
            referencedRelation: "live_class_questions"
            referencedColumns: ["id"]
          },
        ]
      }
      live_class_questions: {
        Row: {
          answer: string | null
          answered_at: string | null
          answered_by: string | null
          body: string
          created_at: string
          id: string
          session_id: string
          status: string
          student_id: string
          tenant_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          answer?: string | null
          answered_at?: string | null
          answered_by?: string | null
          body: string
          created_at?: string
          id?: string
          session_id: string
          status?: string
          student_id: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          answer?: string | null
          answered_at?: string | null
          answered_by?: string | null
          body?: string
          created_at?: string
          id?: string
          session_id?: string
          status?: string
          student_id?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "live_class_questions_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "live_class_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      live_class_sessions: {
        Row: {
          actual_ended_at: string | null
          artifact_sync_status: string
          attendee_camera_default: boolean
          attendee_mic_default: boolean
          breakout_enabled: boolean
          capacity: number
          class_mode: string
          cohort_reference: string | null
          created_at: string
          delivery_mode: string
          end_evidence_reference: string | null
          ends_at: string
          id: string
          join_url: string | null
          lesson_pack_status: string
          moderator_user_ids: string[]
          module_id: string | null
          organiser_user_id: string
          polls_enabled: boolean
          provider: string
          provider_event_id: string | null
          provider_meeting_id: string | null
          qna_enabled: boolean
          recording_enabled: boolean
          room_name: string | null
          schedule_source: string
          starts_at: string
          status: string
          teams_sync_status: string
          tenant_id: string
          title: string
          transcript_enabled: boolean
          whiteboard_enabled: boolean
        }
        ComputedFields: never
        Insert: {
          actual_ended_at?: string | null
          artifact_sync_status?: string
          attendee_camera_default?: boolean
          attendee_mic_default?: boolean
          breakout_enabled?: boolean
          capacity?: number
          class_mode?: string
          cohort_reference?: string | null
          created_at?: string
          delivery_mode?: string
          end_evidence_reference?: string | null
          ends_at: string
          id?: string
          join_url?: string | null
          lesson_pack_status?: string
          moderator_user_ids?: string[]
          module_id?: string | null
          organiser_user_id: string
          polls_enabled?: boolean
          provider?: string
          provider_event_id?: string | null
          provider_meeting_id?: string | null
          qna_enabled?: boolean
          recording_enabled?: boolean
          room_name?: string | null
          schedule_source?: string
          starts_at: string
          status?: string
          teams_sync_status?: string
          tenant_id: string
          title: string
          transcript_enabled?: boolean
          whiteboard_enabled?: boolean
        }
        Update: {
          actual_ended_at?: string | null
          artifact_sync_status?: string
          attendee_camera_default?: boolean
          attendee_mic_default?: boolean
          breakout_enabled?: boolean
          capacity?: number
          class_mode?: string
          cohort_reference?: string | null
          created_at?: string
          delivery_mode?: string
          end_evidence_reference?: string | null
          ends_at?: string
          id?: string
          join_url?: string | null
          lesson_pack_status?: string
          moderator_user_ids?: string[]
          module_id?: string | null
          organiser_user_id?: string
          polls_enabled?: boolean
          provider?: string
          provider_event_id?: string | null
          provider_meeting_id?: string | null
          qna_enabled?: boolean
          recording_enabled?: boolean
          room_name?: string | null
          schedule_source?: string
          starts_at?: string
          status?: string
          teams_sync_status?: string
          tenant_id?: string
          title?: string
          transcript_enabled?: boolean
          whiteboard_enabled?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "live_class_sessions_module_id_fkey"
            columns: ["module_id"]
            isOneToOne: false
            referencedRelation: "modules"
            referencedColumns: ["id"]
          },
        ]
      }
      lms_lab_class_invitations: {
        Row: {
          created_at: string
          invited_by: string
          run_id: string
          status: string
          student_id: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          invited_by: string
          run_id: string
          status?: string
          student_id: string
          tenant_id: string
        }
        Update: {
          created_at?: string
          invited_by?: string
          run_id?: string
          status?: string
          student_id?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "lms_lab_class_invitations_run_id_fkey"
            columns: ["run_id"]
            isOneToOne: false
            referencedRelation: "lab_class_runs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lms_lab_class_invitations_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lms_lab_class_invitations_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      lms_lab_offerings: {
        Row: {
          created_at: string
          created_by: string
          description: string
          id: string
          launch_enabled: boolean
          max_active_learners: number
          modes: string[]
          module_id: string
          published: boolean
          self_study_attempts: number
          session_minutes: number
          template_id: string
          tenant_id: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          description?: string
          id?: string
          launch_enabled?: boolean
          max_active_learners?: number
          modes?: string[]
          module_id: string
          published?: boolean
          self_study_attempts?: number
          session_minutes?: number
          template_id: string
          tenant_id: string
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string
          description?: string
          id?: string
          launch_enabled?: boolean
          max_active_learners?: number
          modes?: string[]
          module_id?: string
          published?: boolean
          self_study_attempts?: number
          session_minutes?: number
          template_id?: string
          tenant_id?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "lms_lab_offerings_module_id_fkey"
            columns: ["module_id"]
            isOneToOne: false
            referencedRelation: "modules"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lms_lab_offerings_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "lab_templates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lms_lab_offerings_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lms_lab_offerings_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      messages: {
        Row: {
          attachment_name: string | null
          attachment_path: string | null
          content: string
          conversation_id: string
          created_at: string
          id: string
          read: boolean
          sender_id: string
          sender_name: string
        }
        ComputedFields: never
        Insert: {
          attachment_name?: string | null
          attachment_path?: string | null
          content: string
          conversation_id: string
          created_at?: string
          id?: string
          read?: boolean
          sender_id: string
          sender_name: string
        }
        Update: {
          attachment_name?: string | null
          attachment_path?: string | null
          content?: string
          conversation_id?: string
          created_at?: string
          id?: string
          read?: boolean
          sender_id?: string
          sender_name?: string
        }
        Relationships: [
          {
            foreignKeyName: "messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      microsoft_brand_profiles: {
        Row: {
          active: boolean
          help_url: string | null
          id: string
          invitation_logo_reference: string | null
          logo_dark_reference: string | null
          logo_light_reference: string | null
          meeting_background_reference: string | null
          name: string
          primary_hex: string | null
          privacy_url: string | null
          signin_background_reference: string | null
          tenant_id: string
          terms_url: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          help_url?: string | null
          id?: string
          invitation_logo_reference?: string | null
          logo_dark_reference?: string | null
          logo_light_reference?: string | null
          meeting_background_reference?: string | null
          name?: string
          primary_hex?: string | null
          privacy_url?: string | null
          signin_background_reference?: string | null
          tenant_id: string
          terms_url?: string | null
        }
        Update: {
          active?: boolean
          help_url?: string | null
          id?: string
          invitation_logo_reference?: string | null
          logo_dark_reference?: string | null
          logo_light_reference?: string | null
          meeting_background_reference?: string | null
          name?: string
          primary_hex?: string | null
          privacy_url?: string | null
          signin_background_reference?: string | null
          tenant_id?: string
          terms_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "microsoft_brand_profiles_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "microsoft_brand_profiles_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      microsoft_education_accounts: {
        Row: {
          disabled_at: string | null
          entra_object_id: string | null
          id: string
          institutional_email: string | null
          license_sku: string | null
          provisioned_at: string | null
          provisioning_status: string
          role_type: string
          tenant_id: string
          user_id: string
          user_principal_name: string | null
        }
        ComputedFields: never
        Insert: {
          disabled_at?: string | null
          entra_object_id?: string | null
          id?: string
          institutional_email?: string | null
          license_sku?: string | null
          provisioned_at?: string | null
          provisioning_status?: string
          role_type: string
          tenant_id: string
          user_id: string
          user_principal_name?: string | null
        }
        Update: {
          disabled_at?: string | null
          entra_object_id?: string | null
          id?: string
          institutional_email?: string | null
          license_sku?: string | null
          provisioned_at?: string | null
          provisioning_status?: string
          role_type?: string
          tenant_id?: string
          user_id?: string
          user_principal_name?: string | null
        }
        Relationships: []
      }
      module_staff_eligibility: {
        Row: {
          active: boolean
          approved_at: string | null
          approved_by: string | null
          eligibility_score: number | null
          id: string
          module_id: string
          reasons: NonNullable<Json>
          tenant_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          approved_at?: string | null
          approved_by?: string | null
          eligibility_score?: number | null
          id?: string
          module_id: string
          reasons?: NonNullable<Json>
          tenant_id: string
          user_id: string
        }
        Update: {
          active?: boolean
          approved_at?: string | null
          approved_by?: string | null
          eligibility_score?: number | null
          id?: string
          module_id?: string
          reasons?: NonNullable<Json>
          tenant_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "module_staff_eligibility_module_id_fkey"
            columns: ["module_id"]
            isOneToOne: false
            referencedRelation: "modules"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "module_staff_eligibility_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "module_staff_eligibility_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      modules: {
        Row: {
          code: string | null
          created_at: string
          credits: number | null
          id: string
          lecturer_id: string | null
          module_number: string | null
          programme_id: string
          status: Database["public"]["Enums"]["programme_status"]
          tenant_id: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          code?: string | null
          created_at?: string
          credits?: number | null
          id?: string
          lecturer_id?: string | null
          module_number?: string | null
          programme_id: string
          status?: Database["public"]["Enums"]["programme_status"]
          tenant_id: string
          title: string
          updated_at?: string
        }
        Update: {
          code?: string | null
          created_at?: string
          credits?: number | null
          id?: string
          lecturer_id?: string | null
          module_number?: string | null
          programme_id?: string
          status?: Database["public"]["Enums"]["programme_status"]
          tenant_id?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "modules_programme_id_fkey"
            columns: ["programme_id"]
            isOneToOne: false
            referencedRelation: "programmes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "modules_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "modules_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_preferences: {
        Row: {
          assignment_deadlines_email: boolean | null
          assignment_deadlines_push: boolean | null
          assignment_deadlines_sms: boolean | null
          attendance_warnings_email: boolean | null
          attendance_warnings_push: boolean | null
          attendance_warnings_sms: boolean | null
          class_changes_email: boolean | null
          class_changes_push: boolean | null
          class_changes_sms: boolean | null
          created_at: string | null
          fee_reminders_email: boolean | null
          fee_reminders_push: boolean | null
          fee_reminders_sms: boolean | null
          grade_releases_email: boolean | null
          grade_releases_push: boolean | null
          grade_releases_sms: boolean | null
          id: string
          messages_email: boolean | null
          messages_push: boolean | null
          messages_sms: boolean | null
          updated_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          assignment_deadlines_email?: boolean | null
          assignment_deadlines_push?: boolean | null
          assignment_deadlines_sms?: boolean | null
          attendance_warnings_email?: boolean | null
          attendance_warnings_push?: boolean | null
          attendance_warnings_sms?: boolean | null
          class_changes_email?: boolean | null
          class_changes_push?: boolean | null
          class_changes_sms?: boolean | null
          created_at?: string | null
          fee_reminders_email?: boolean | null
          fee_reminders_push?: boolean | null
          fee_reminders_sms?: boolean | null
          grade_releases_email?: boolean | null
          grade_releases_push?: boolean | null
          grade_releases_sms?: boolean | null
          id?: string
          messages_email?: boolean | null
          messages_push?: boolean | null
          messages_sms?: boolean | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          assignment_deadlines_email?: boolean | null
          assignment_deadlines_push?: boolean | null
          assignment_deadlines_sms?: boolean | null
          attendance_warnings_email?: boolean | null
          attendance_warnings_push?: boolean | null
          attendance_warnings_sms?: boolean | null
          class_changes_email?: boolean | null
          class_changes_push?: boolean | null
          class_changes_sms?: boolean | null
          created_at?: string | null
          fee_reminders_email?: boolean | null
          fee_reminders_push?: boolean | null
          fee_reminders_sms?: boolean | null
          grade_releases_email?: boolean | null
          grade_releases_push?: boolean | null
          grade_releases_sms?: boolean | null
          id?: string
          messages_email?: boolean | null
          messages_push?: boolean | null
          messages_sms?: boolean | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      notifications: {
        Row: {
          created_at: string
          id: string
          message: string
          read: boolean
          severity: string
          tenant_id: string | null
          title: string
          type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          message: string
          read?: boolean
          severity?: string
          tenant_id?: string | null
          title: string
          type?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          message?: string
          read?: boolean
          severity?: string
          tenant_id?: string | null
          title?: string
          type?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      omniqora_cohort_intelligence: {
        Row: {
          attendance_rate: number | null
          calculated_at: string
          cohort_reference: string
          completion_rate: number | null
          course_id: string | null
          engagement_score: number | null
          high_attention_count: number
          id: string
          lab_completion_rate: number | null
          learner_count: number
          placement_completion_rate: number | null
          recommended_interventions: NonNullable<Json>
          resubmission_rate: number | null
          tenant_id: string
          weak_criteria: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          attendance_rate?: number | null
          calculated_at?: string
          cohort_reference: string
          completion_rate?: number | null
          course_id?: string | null
          engagement_score?: number | null
          high_attention_count?: number
          id?: string
          lab_completion_rate?: number | null
          learner_count?: number
          placement_completion_rate?: number | null
          recommended_interventions?: NonNullable<Json>
          resubmission_rate?: number | null
          tenant_id: string
          weak_criteria?: NonNullable<Json>
        }
        Update: {
          attendance_rate?: number | null
          calculated_at?: string
          cohort_reference?: string
          completion_rate?: number | null
          course_id?: string | null
          engagement_score?: number | null
          high_attention_count?: number
          id?: string
          lab_completion_rate?: number | null
          learner_count?: number
          placement_completion_rate?: number | null
          recommended_interventions?: NonNullable<Json>
          resubmission_rate?: number | null
          tenant_id?: string
          weak_criteria?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "omniqora_cohort_intelligence_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "omniqora_cohort_intelligence_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      omniqora_course_criteria_intelligence: {
        Row: {
          ai_human_disagreement_count: number
          attempts: number
          calculated_at: string
          course_id: string
          criterion_reference: string
          id: string
          iqa_flags: number
          met_count: number
          module_id: string | null
          resubmission_count: number
          signals: NonNullable<Json>
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          ai_human_disagreement_count?: number
          attempts?: number
          calculated_at?: string
          course_id: string
          criterion_reference: string
          id?: string
          iqa_flags?: number
          met_count?: number
          module_id?: string | null
          resubmission_count?: number
          signals?: NonNullable<Json>
          tenant_id: string
        }
        Update: {
          ai_human_disagreement_count?: number
          attempts?: number
          calculated_at?: string
          course_id?: string
          criterion_reference?: string
          id?: string
          iqa_flags?: number
          met_count?: number
          module_id?: string | null
          resubmission_count?: number
          signals?: NonNullable<Json>
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "omniqora_course_criteria_intelligence_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "omniqora_course_criteria_intelligence_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      omniqora_education_events: {
        Row: {
          actor_id: string | null
          correlation_id: string | null
          entity_id: string | null
          entity_type: string | null
          event_type: string
          exported_at: string | null
          id: string
          occurred_at: string
          outbox_id: string | null
          payload: NonNullable<Json>
          source: string
          student_id: string | null
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          correlation_id?: string | null
          entity_id?: string | null
          entity_type?: string | null
          event_type: string
          exported_at?: string | null
          id?: string
          occurred_at?: string
          outbox_id?: string | null
          payload?: NonNullable<Json>
          source?: string
          student_id?: string | null
          tenant_id: string
        }
        Update: {
          actor_id?: string | null
          correlation_id?: string | null
          entity_id?: string | null
          entity_type?: string | null
          event_type?: string
          exported_at?: string | null
          id?: string
          occurred_at?: string
          outbox_id?: string | null
          payload?: NonNullable<Json>
          source?: string
          student_id?: string | null
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "omniqora_education_events_outbox_id_fkey"
            columns: ["outbox_id"]
            isOneToOne: true
            referencedRelation: "omniqora_event_outbox"
            referencedColumns: ["id"]
          },
        ]
      }
      omniqora_event_outbox: {
        Row: {
          attempts: number
          created_at: string
          entity_type: string | null
          event_type: string
          exported_at: string | null
          factory_run_id: string | null
          id: string
          last_error: string | null
          lease_token: string | null
          lease_until: string | null
          next_attempt_at: string | null
          payload: NonNullable<Json>
          processed_at: string | null
          source_id: string
          source_table: string
          status: string
          student_id: string | null
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          created_at?: string
          entity_type?: string | null
          event_type: string
          exported_at?: string | null
          factory_run_id?: string | null
          id?: string
          last_error?: string | null
          lease_token?: string | null
          lease_until?: string | null
          next_attempt_at?: string | null
          payload?: NonNullable<Json>
          processed_at?: string | null
          source_id: string
          source_table: string
          status?: string
          student_id?: string | null
          tenant_id: string
        }
        Update: {
          attempts?: number
          created_at?: string
          entity_type?: string | null
          event_type?: string
          exported_at?: string | null
          factory_run_id?: string | null
          id?: string
          last_error?: string | null
          lease_token?: string | null
          lease_until?: string | null
          next_attempt_at?: string | null
          payload?: NonNullable<Json>
          processed_at?: string | null
          source_id?: string
          source_table?: string
          status?: string
          student_id?: string | null
          tenant_id?: string
        }
        Relationships: []
      }
      omniqora_executive_snapshots: {
        Row: {
          active_courses: number
          attendance_rate: number | null
          completion_rate: number | null
          created_at: string
          engagement_score: number | null
          financial_signals: NonNullable<Json>
          high_attention: number
          id: string
          labs_completed: number
          learners: number
          open_interventions: number
          placements_completed: number
          progression_signals: NonNullable<Json>
          quality_signals: NonNullable<Json>
          snapshot_date: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          active_courses?: number
          attendance_rate?: number | null
          completion_rate?: number | null
          created_at?: string
          engagement_score?: number | null
          financial_signals?: NonNullable<Json>
          high_attention?: number
          id?: string
          labs_completed?: number
          learners?: number
          open_interventions?: number
          placements_completed?: number
          progression_signals?: NonNullable<Json>
          quality_signals?: NonNullable<Json>
          snapshot_date?: string
          tenant_id: string
        }
        Update: {
          active_courses?: number
          attendance_rate?: number | null
          completion_rate?: number | null
          created_at?: string
          engagement_score?: number | null
          financial_signals?: NonNullable<Json>
          high_attention?: number
          id?: string
          labs_completed?: number
          learners?: number
          open_interventions?: number
          placements_completed?: number
          progression_signals?: NonNullable<Json>
          quality_signals?: NonNullable<Json>
          snapshot_date?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "omniqora_executive_snapshots_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "omniqora_executive_snapshots_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      omniqora_interventions: {
        Row: {
          assigned_to: string | null
          created_at: string
          due_at: string | null
          human_decision: string | null
          human_notes: string | null
          id: string
          intelligence_id: string | null
          intervention_type: string
          priority: string
          rationale: string | null
          recommended_actions: NonNullable<Json>
          resolved_at: string | null
          status: string
          student_id: string
          tenant_id: string
          title: string
        }
        ComputedFields: never
        Insert: {
          assigned_to?: string | null
          created_at?: string
          due_at?: string | null
          human_decision?: string | null
          human_notes?: string | null
          id?: string
          intelligence_id?: string | null
          intervention_type: string
          priority?: string
          rationale?: string | null
          recommended_actions?: NonNullable<Json>
          resolved_at?: string | null
          status?: string
          student_id: string
          tenant_id: string
          title: string
        }
        Update: {
          assigned_to?: string | null
          created_at?: string
          due_at?: string | null
          human_decision?: string | null
          human_notes?: string | null
          id?: string
          intelligence_id?: string | null
          intervention_type?: string
          priority?: string
          rationale?: string | null
          recommended_actions?: NonNullable<Json>
          resolved_at?: string | null
          status?: string
          student_id?: string
          tenant_id?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "omniqora_interventions_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "omniqora_interventions_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "omniqora_interventions_tenant_id_intelligence_id_fkey"
            columns: ["tenant_id", "intelligence_id"]
            isOneToOne: false
            referencedRelation: "omniqora_student_intelligence"
            referencedColumns: ["tenant_id", "id"]
          },
        ]
      }
      omniqora_knowledge_chunks: {
        Row: {
          body: string
          chunk_index: number
          created_at: string
          document_id: string
          id: string
          revision: number
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          chunk_index: number
          created_at?: string
          document_id: string
          id?: string
          revision: number
          tenant_id: string
        }
        Update: {
          body?: string
          chunk_index?: number
          created_at?: string
          document_id?: string
          id?: string
          revision?: number
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "omniqora_knowledge_chunks_document_id_tenant_id_fkey"
            columns: ["document_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "omniqora_knowledge_documents"
            referencedColumns: ["id", "tenant_id"]
          },
        ]
      }
      omniqora_knowledge_documents: {
        Row: {
          approval_status: string
          content_reference: string | null
          content_revision: number
          course_id: string | null
          created_by: string | null
          embedding_reference: string | null
          id: string
          indexed_at: string | null
          last_edited_by: string | null
          metadata: NonNullable<Json>
          module_id: string | null
          qualification_route: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          source_id: string | null
          source_text: string | null
          source_type: string
          tenant_id: string
          title: string
          updated_at: string
          version: string | null
          visibility: string
        }
        ComputedFields: never
        Insert: {
          approval_status?: string
          content_reference?: string | null
          content_revision?: number
          course_id?: string | null
          created_by?: string | null
          embedding_reference?: string | null
          id?: string
          indexed_at?: string | null
          last_edited_by?: string | null
          metadata?: NonNullable<Json>
          module_id?: string | null
          qualification_route?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          source_id?: string | null
          source_text?: string | null
          source_type: string
          tenant_id: string
          title: string
          updated_at?: string
          version?: string | null
          visibility?: string
        }
        Update: {
          approval_status?: string
          content_reference?: string | null
          content_revision?: number
          course_id?: string | null
          created_by?: string | null
          embedding_reference?: string | null
          id?: string
          indexed_at?: string | null
          last_edited_by?: string | null
          metadata?: NonNullable<Json>
          module_id?: string | null
          qualification_route?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          source_id?: string | null
          source_text?: string | null
          source_type?: string
          tenant_id?: string
          title?: string
          updated_at?: string
          version?: string | null
          visibility?: string
        }
        Relationships: []
      }
      omniqora_knowledge_reviews: {
        Row: {
          actor_id: string
          created_at: string
          decision: string
          document_id: string
          id: string
          revision: number
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          actor_id: string
          created_at?: string
          decision: string
          document_id: string
          id?: string
          revision: number
          tenant_id: string
        }
        Update: {
          actor_id?: string
          created_at?: string
          decision?: string
          document_id?: string
          id?: string
          revision?: number
          tenant_id?: string
        }
        Relationships: []
      }
      omniqora_organisation_intelligence: {
        Row: {
          active_courses: number
          assessment_quality: NonNullable<Json>
          attendance_rate: number | null
          calculated_at: string
          capacity_signals: NonNullable<Json>
          completion_rate: number | null
          engagement_score: number | null
          high_attention_count: number
          id: string
          interventions: NonNullable<Json>
          learner_count: number
          scope_id: string | null
          scope_reference: string | null
          scope_type: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          active_courses?: number
          assessment_quality?: NonNullable<Json>
          attendance_rate?: number | null
          calculated_at?: string
          capacity_signals?: NonNullable<Json>
          completion_rate?: number | null
          engagement_score?: number | null
          high_attention_count?: number
          id?: string
          interventions?: NonNullable<Json>
          learner_count?: number
          scope_id?: string | null
          scope_reference?: string | null
          scope_type: string
          tenant_id: string
        }
        Update: {
          active_courses?: number
          assessment_quality?: NonNullable<Json>
          attendance_rate?: number | null
          calculated_at?: string
          capacity_signals?: NonNullable<Json>
          completion_rate?: number | null
          engagement_score?: number | null
          high_attention_count?: number
          id?: string
          interventions?: NonNullable<Json>
          learner_count?: number
          scope_id?: string | null
          scope_reference?: string | null
          scope_type?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "omniqora_organisation_intelligence_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "omniqora_organisation_intelligence_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      omniqora_student_intelligence: {
        Row: {
          assessment_score: number | null
          attendance_score: number | null
          calculated_at: string
          career_readiness_score: number | null
          engagement_score: number | null
          factors: NonNullable<Json>
          human_review_status: string
          id: string
          lab_score: number | null
          model_version: string | null
          recommendations: NonNullable<Json>
          risk_score: number
          student_id: string
          tenant_id: string
          tuition_score: number | null
        }
        ComputedFields: never
        Insert: {
          assessment_score?: number | null
          attendance_score?: number | null
          calculated_at?: string
          career_readiness_score?: number | null
          engagement_score?: number | null
          factors?: NonNullable<Json>
          human_review_status?: string
          id?: string
          lab_score?: number | null
          model_version?: string | null
          recommendations?: NonNullable<Json>
          risk_score?: number
          student_id: string
          tenant_id: string
          tuition_score?: number | null
        }
        Update: {
          assessment_score?: number | null
          attendance_score?: number | null
          calculated_at?: string
          career_readiness_score?: number | null
          engagement_score?: number | null
          factors?: NonNullable<Json>
          human_review_status?: string
          id?: string
          lab_score?: number | null
          model_version?: string | null
          recommendations?: NonNullable<Json>
          risk_score?: number
          student_id?: string
          tenant_id?: string
          tuition_score?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "omniqora_student_intelligence_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "omniqora_student_intelligence_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      onboarding_application_drafts: {
        Row: {
          answers: NonNullable<Json>
          kind: string
          tenant_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          answers?: NonNullable<Json>
          kind: string
          tenant_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          answers?: NonNullable<Json>
          kind?: string
          tenant_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "onboarding_application_drafts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      onboarding_application_events: {
        Row: {
          action: string
          actor_id: string
          created_at: string
          id: string
          kind: string
          note: string
          snapshot: NonNullable<Json>
          tenant_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id: string
          created_at?: string
          id?: string
          kind: string
          note?: string
          snapshot: NonNullable<Json>
          tenant_id: string
          user_id: string
        }
        Update: {
          action?: string
          actor_id?: string
          created_at?: string
          id?: string
          kind?: string
          note?: string
          snapshot?: NonNullable<Json>
          tenant_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "onboarding_application_events_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "onboarding_application_events_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "onboarding_application_events_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "onboarding_application_events_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      onboarding_module_registrations: {
        Row: {
          enrolment_id: string
          module_id: string
          recorded_at: string
          recorded_by: string
          status: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          enrolment_id: string
          module_id: string
          recorded_at?: string
          recorded_by: string
          status: string
          tenant_id: string
        }
        Update: {
          enrolment_id?: string
          module_id?: string
          recorded_at?: string
          recorded_by?: string
          status?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "onboarding_module_registrations_enrolment_id_fkey"
            columns: ["enrolment_id"]
            isOneToOne: false
            referencedRelation: "student_enrolments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "onboarding_module_registrations_module_id_fkey"
            columns: ["module_id"]
            isOneToOne: false
            referencedRelation: "modules"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "onboarding_module_registrations_recorded_by_fkey"
            columns: ["recorded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "onboarding_module_registrations_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "onboarding_module_registrations_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      onboarding_teaching_reviews: {
        Row: {
          decision: string
          declaration: NonNullable<Json>
          evidence_reference: string
          framework: string
          id: string
          lecturer_id: string
          maximum_level: string
          reviewed_at: string
          reviewed_by: string
          slot: number
          subject: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          decision: string
          declaration: NonNullable<Json>
          evidence_reference: string
          framework: string
          id?: string
          lecturer_id: string
          maximum_level: string
          reviewed_at?: string
          reviewed_by: string
          slot: number
          subject: string
          tenant_id: string
        }
        Update: {
          decision?: string
          declaration?: NonNullable<Json>
          evidence_reference?: string
          framework?: string
          id?: string
          lecturer_id?: string
          maximum_level?: string
          reviewed_at?: string
          reviewed_by?: string
          slot?: number
          subject?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "onboarding_teaching_reviews_lecturer_id_fkey"
            columns: ["lecturer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "onboarding_teaching_reviews_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "onboarding_teaching_reviews_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "onboarding_teaching_reviews_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      parent_student_links: {
        Row: {
          created_at: string
          id: string
          parent_id: string
          relationship: string
          student_id: string
          tenant_id: string | null
          verification_reference: string | null
          verified: boolean
          verified_at: string | null
          verified_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          parent_id: string
          relationship?: string
          student_id: string
          tenant_id?: string | null
          verification_reference?: string | null
          verified?: boolean
          verified_at?: string | null
          verified_by?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          parent_id?: string
          relationship?: string
          student_id?: string
          tenant_id?: string | null
          verification_reference?: string | null
          verified?: boolean
          verified_at?: string | null
          verified_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "parent_student_links_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "parent_student_links_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      partner_directory: {
        Row: {
          active: boolean
          agreement_status: string
          capabilities: NonNullable<Json>
          city: string | null
          contact_reference: string | null
          country: string
          created_at: string
          id: string
          name: string
          partner_size: string
          partner_type: string
          province: string | null
          sector: string | null
          tenant_id: string
          verification_status: string
          website: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          agreement_status?: string
          capabilities?: NonNullable<Json>
          city?: string | null
          contact_reference?: string | null
          country?: string
          created_at?: string
          id?: string
          name: string
          partner_size?: string
          partner_type: string
          province?: string | null
          sector?: string | null
          tenant_id: string
          verification_status?: string
          website?: string | null
        }
        Update: {
          active?: boolean
          agreement_status?: string
          capabilities?: NonNullable<Json>
          city?: string | null
          contact_reference?: string | null
          country?: string
          created_at?: string
          id?: string
          name?: string
          partner_size?: string
          partner_type?: string
          province?: string | null
          sector?: string | null
          tenant_id?: string
          verification_status?: string
          website?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "partner_directory_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "partner_directory_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      partner_universities: {
        Row: {
          commission: string | null
          country: string
          created_at: string
          fee: string | null
          flag: string
          id: string
          ielts: string | null
          intake: string | null
          name: string
          programme: string
          status: string
          updated_at: string
          url: string
        }
        ComputedFields: never
        Insert: {
          commission?: string | null
          country: string
          created_at?: string
          fee?: string | null
          flag?: string
          id?: string
          ielts?: string | null
          intake?: string | null
          name: string
          programme: string
          status?: string
          updated_at?: string
          url: string
        }
        Update: {
          commission?: string | null
          country?: string
          created_at?: string
          fee?: string | null
          flag?: string
          id?: string
          ielts?: string | null
          intake?: string | null
          name?: string
          programme?: string
          status?: string
          updated_at?: string
          url?: string
        }
        Relationships: []
      }
      payments: {
        Row: {
          amount: number
          bank_name: string | null
          created_at: string
          id: string
          invoice_id: string
          method: Database["public"]["Enums"]["payment_method"]
          notes: string | null
          receipt_url: string | null
          reference_number: string | null
          sender_account: string | null
          status: string
          tenant_id: string | null
          updated_at: string
          verified_at: string | null
          verified_by: string | null
        }
        ComputedFields: never
        Insert: {
          amount?: number
          bank_name?: string | null
          created_at?: string
          id?: string
          invoice_id: string
          method?: Database["public"]["Enums"]["payment_method"]
          notes?: string | null
          receipt_url?: string | null
          reference_number?: string | null
          sender_account?: string | null
          status?: string
          tenant_id?: string | null
          updated_at?: string
          verified_at?: string | null
          verified_by?: string | null
        }
        Update: {
          amount?: number
          bank_name?: string | null
          created_at?: string
          id?: string
          invoice_id?: string
          method?: Database["public"]["Enums"]["payment_method"]
          notes?: string | null
          receipt_url?: string | null
          reference_number?: string | null
          sender_account?: string | null
          status?: string
          tenant_id?: string | null
          updated_at?: string
          verified_at?: string | null
          verified_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "payments_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      plagiarism_reports: {
        Row: {
          ai_generated_score: number
          analyzed_at: string | null
          created_at: string
          flagged_passages: Json | null
          id: string
          overall_score: number
          similarity_sources: Json | null
          status: string
          submission_id: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          ai_generated_score?: number
          analyzed_at?: string | null
          created_at?: string
          flagged_passages?: Json | null
          id?: string
          overall_score?: number
          similarity_sources?: Json | null
          status?: string
          submission_id: string
          tenant_id: string
        }
        Update: {
          ai_generated_score?: number
          analyzed_at?: string | null
          created_at?: string
          flagged_passages?: Json | null
          id?: string
          overall_score?: number
          similarity_sources?: Json | null
          status?: string
          submission_id?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "plagiarism_reports_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "submissions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "plagiarism_reports_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "plagiarism_reports_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      practical_logbook_entries: {
        Row: {
          activity_date: string
          assessor_status: string
          cohort_id: string | null
          competency_code: string | null
          course_id: string
          created_at: string
          evidence_reference: string | null
          hours: number
          id: string
          partner_id: string | null
          student_id: string
          supervisor_name: string | null
          supervisor_signoff: boolean
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          activity_date: string
          assessor_status?: string
          cohort_id?: string | null
          competency_code?: string | null
          course_id: string
          created_at?: string
          evidence_reference?: string | null
          hours?: number
          id?: string
          partner_id?: string | null
          student_id: string
          supervisor_name?: string | null
          supervisor_signoff?: boolean
          tenant_id: string
        }
        Update: {
          activity_date?: string
          assessor_status?: string
          cohort_id?: string | null
          competency_code?: string | null
          course_id?: string
          created_at?: string
          evidence_reference?: string | null
          hours?: number
          id?: string
          partner_id?: string | null
          student_id?: string
          supervisor_name?: string | null
          supervisor_signoff?: boolean
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "practical_logbook_entries_tenant_id_cohort_id_fkey"
            columns: ["tenant_id", "cohort_id"]
            isOneToOne: false
            referencedRelation: "course_cohorts"
            referencedColumns: ["tenant_id", "id"]
          },
          {
            foreignKeyName: "practical_logbook_entries_tenant_id_course_id_fkey"
            columns: ["tenant_id", "course_id"]
            isOneToOne: false
            referencedRelation: "course_catalogue"
            referencedColumns: ["tenant_id", "id"]
          },
          {
            foreignKeyName: "practical_logbook_entries_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "practical_logbook_entries_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "practical_logbook_entries_tenant_id_partner_id_fkey"
            columns: ["tenant_id", "partner_id"]
            isOneToOne: false
            referencedRelation: "partner_directory"
            referencedColumns: ["tenant_id", "id"]
          },
        ]
      }
      production_integrations: {
        Row: {
          category: string
          id: string
          integration_key: string
          last_error: string | null
          last_health_at: string | null
          metadata: NonNullable<Json>
          required_for_launch: boolean
          status: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          category: string
          id?: string
          integration_key: string
          last_error?: string | null
          last_health_at?: string | null
          metadata?: NonNullable<Json>
          required_for_launch?: boolean
          status?: string
          tenant_id: string
        }
        Update: {
          category?: string
          id?: string
          integration_key?: string
          last_error?: string | null
          last_health_at?: string | null
          metadata?: NonNullable<Json>
          required_for_launch?: boolean
          status?: string
          tenant_id?: string
        }
        Relationships: []
      }
      production_readiness_checks: {
        Row: {
          category: string
          check_key: string
          checked_at: string | null
          checked_by: string | null
          evidence_reference: string | null
          id: string
          notes: string | null
          revision: number
          status: string
          tenant_id: string
          valid_until: string | null
        }
        ComputedFields: never
        Insert: {
          category: string
          check_key: string
          checked_at?: string | null
          checked_by?: string | null
          evidence_reference?: string | null
          id?: string
          notes?: string | null
          revision?: number
          status?: string
          tenant_id: string
          valid_until?: string | null
        }
        Update: {
          category?: string
          check_key?: string
          checked_at?: string | null
          checked_by?: string | null
          evidence_reference?: string | null
          id?: string
          notes?: string | null
          revision?: number
          status?: string
          tenant_id?: string
          valid_until?: string | null
        }
        Relationships: []
      }
      production_readiness_reviews: {
        Row: {
          check_id: string
          created_at: string
          evidence_reference: string | null
          id: string
          new_status: string
          notes: string | null
          old_status: string
          reviewed_by: string
          revision: number
          tenant_id: string
          valid_until: string | null
        }
        ComputedFields: never
        Insert: {
          check_id: string
          created_at?: string
          evidence_reference?: string | null
          id?: string
          new_status: string
          notes?: string | null
          old_status: string
          reviewed_by: string
          revision: number
          tenant_id: string
          valid_until?: string | null
        }
        Update: {
          check_id?: string
          created_at?: string
          evidence_reference?: string | null
          id?: string
          new_status?: string
          notes?: string | null
          old_status?: string
          reviewed_by?: string
          revision?: number
          tenant_id?: string
          valid_until?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "production_readiness_reviews_check_id_fkey"
            columns: ["check_id"]
            isOneToOne: false
            referencedRelation: "production_readiness_checks"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          email: string
          full_name: string
          id: string
          phone: string | null
          tenant_id: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string
          email: string
          full_name: string
          id?: string
          phone?: string | null
          tenant_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          email?: string
          full_name?: string
          id?: string
          phone?: string | null
          tenant_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "profiles_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "profiles_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      programmes: {
        Row: {
          awarding_body: Database["public"]["Enums"]["awarding_body"]
          course_number: string | null
          created_at: string
          credits: number | null
          duration: string | null
          enrolled: number | null
          entry_requirements: Json | null
          id: string
          launch_phase: number | null
          level: string
          modules_count: number | null
          progression_pathway: Json | null
          status: Database["public"]["Enums"]["programme_status"]
          tenant_id: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          awarding_body: Database["public"]["Enums"]["awarding_body"]
          course_number?: string | null
          created_at?: string
          credits?: number | null
          duration?: string | null
          enrolled?: number | null
          entry_requirements?: Json | null
          id?: string
          launch_phase?: number | null
          level: string
          modules_count?: number | null
          progression_pathway?: Json | null
          status?: Database["public"]["Enums"]["programme_status"]
          tenant_id: string
          title: string
          updated_at?: string
        }
        Update: {
          awarding_body?: Database["public"]["Enums"]["awarding_body"]
          course_number?: string | null
          created_at?: string
          credits?: number | null
          duration?: string | null
          enrolled?: number | null
          entry_requirements?: Json | null
          id?: string
          launch_phase?: number | null
          level?: string
          modules_count?: number | null
          progression_pathway?: Json | null
          status?: Database["public"]["Enums"]["programme_status"]
          tenant_id?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "programmes_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "programmes_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      psdf_opportunity_matrix: {
        Row: {
          blockers: NonNullable<Json>
          capacity_required: number | null
          claim_rules: NonNullable<Json>
          district: string | null
          employment_commitment_pct: number | null
          equipment_rules: NonNullable<Json>
          funding_opportunity_id: string
          id: string
          last_reviewed_at: string | null
          location_approval_required: boolean | null
          provider_registration: string | null
          readiness_score: number
          source_url: string | null
          source_version: string | null
          stipend_rules: NonNullable<Json>
          tenant_id: string
          trade_course_id: string | null
          trainee_rules: NonNullable<Json>
          trainer_rules: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          blockers?: NonNullable<Json>
          capacity_required?: number | null
          claim_rules?: NonNullable<Json>
          district?: string | null
          employment_commitment_pct?: number | null
          equipment_rules?: NonNullable<Json>
          funding_opportunity_id: string
          id?: string
          last_reviewed_at?: string | null
          location_approval_required?: boolean | null
          provider_registration?: string | null
          readiness_score?: number
          source_url?: string | null
          source_version?: string | null
          stipend_rules?: NonNullable<Json>
          tenant_id: string
          trade_course_id?: string | null
          trainee_rules?: NonNullable<Json>
          trainer_rules?: NonNullable<Json>
        }
        Update: {
          blockers?: NonNullable<Json>
          capacity_required?: number | null
          claim_rules?: NonNullable<Json>
          district?: string | null
          employment_commitment_pct?: number | null
          equipment_rules?: NonNullable<Json>
          funding_opportunity_id?: string
          id?: string
          last_reviewed_at?: string | null
          location_approval_required?: boolean | null
          provider_registration?: string | null
          readiness_score?: number
          source_url?: string | null
          source_version?: string | null
          stipend_rules?: NonNullable<Json>
          tenant_id?: string
          trade_course_id?: string | null
          trainee_rules?: NonNullable<Json>
          trainer_rules?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "psdf_opportunity_matrix_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "psdf_opportunity_matrix_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "psdf_opportunity_matrix_tenant_id_funding_opportunity_id_fkey"
            columns: ["tenant_id", "funding_opportunity_id"]
            isOneToOne: false
            referencedRelation: "funding_opportunities"
            referencedColumns: ["tenant_id", "id"]
          },
          {
            foreignKeyName: "psdf_opportunity_matrix_tenant_id_trade_course_id_fkey"
            columns: ["tenant_id", "trade_course_id"]
            isOneToOne: false
            referencedRelation: "course_catalogue"
            referencedColumns: ["tenant_id", "id"]
          },
        ]
      }
      qab_course_matrix: {
        Row: {
          affiliation_status: string
          assessment_centre: string | null
          assessor_requirement: string | null
          course_id: string
          id: string
          nvqf_level: string | null
          practical_requirement: string | null
          qab_name: string | null
          qab_region: string | null
          qualification_code: string | null
          source_url: string | null
          tenant_id: string
          trainer_requirement: string | null
          verified_at: string | null
        }
        ComputedFields: never
        Insert: {
          affiliation_status?: string
          assessment_centre?: string | null
          assessor_requirement?: string | null
          course_id: string
          id?: string
          nvqf_level?: string | null
          practical_requirement?: string | null
          qab_name?: string | null
          qab_region?: string | null
          qualification_code?: string | null
          source_url?: string | null
          tenant_id: string
          trainer_requirement?: string | null
          verified_at?: string | null
        }
        Update: {
          affiliation_status?: string
          assessment_centre?: string | null
          assessor_requirement?: string | null
          course_id?: string
          id?: string
          nvqf_level?: string | null
          practical_requirement?: string | null
          qab_name?: string | null
          qab_region?: string | null
          qualification_code?: string | null
          source_url?: string | null
          tenant_id?: string
          trainer_requirement?: string | null
          verified_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "qab_course_matrix_tenant_id_course_id_fkey"
            columns: ["tenant_id", "course_id"]
            isOneToOne: false
            referencedRelation: "course_catalogue"
            referencedColumns: ["tenant_id", "id"]
          },
          {
            foreignKeyName: "qab_course_matrix_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "qab_course_matrix_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      quiz_attempts: {
        Row: {
          answers: Json | null
          completed_at: string | null
          id: string
          passed: boolean | null
          percentage: number | null
          quiz_id: string
          score: number | null
          started_at: string | null
          student_id: string
          tenant_id: string
          time_spent_seconds: number | null
          total_points: number | null
        }
        ComputedFields: never
        Insert: {
          answers?: Json | null
          completed_at?: string | null
          id?: string
          passed?: boolean | null
          percentage?: number | null
          quiz_id: string
          score?: number | null
          started_at?: string | null
          student_id: string
          tenant_id: string
          time_spent_seconds?: number | null
          total_points?: number | null
        }
        Update: {
          answers?: Json | null
          completed_at?: string | null
          id?: string
          passed?: boolean | null
          percentage?: number | null
          quiz_id?: string
          score?: number | null
          started_at?: string | null
          student_id?: string
          tenant_id?: string
          time_spent_seconds?: number | null
          total_points?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "quiz_attempts_quiz_id_fkey"
            columns: ["quiz_id"]
            isOneToOne: false
            referencedRelation: "quizzes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quiz_attempts_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quiz_attempts_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      quiz_questions: {
        Row: {
          correct_answer: string
          created_at: string | null
          explanation: string | null
          id: string
          options: Json | null
          points: number | null
          question_text: string
          question_type: Database["public"]["Enums"]["question_type"] | null
          quiz_id: string
          sort_order: number | null
        }
        ComputedFields: never
        Insert: {
          correct_answer: string
          created_at?: string | null
          explanation?: string | null
          id?: string
          options?: Json | null
          points?: number | null
          question_text: string
          question_type?: Database["public"]["Enums"]["question_type"] | null
          quiz_id: string
          sort_order?: number | null
        }
        Update: {
          correct_answer?: string
          created_at?: string | null
          explanation?: string | null
          id?: string
          options?: Json | null
          points?: number | null
          question_text?: string
          question_type?: Database["public"]["Enums"]["question_type"] | null
          quiz_id?: string
          sort_order?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "quiz_questions_quiz_id_fkey"
            columns: ["quiz_id"]
            isOneToOne: false
            referencedRelation: "quizzes"
            referencedColumns: ["id"]
          },
        ]
      }
      quizzes: {
        Row: {
          created_at: string | null
          created_by: string
          description: string | null
          id: string
          max_attempts: number | null
          module_id: string | null
          pass_percentage: number | null
          show_results: boolean | null
          shuffle_questions: boolean | null
          status: Database["public"]["Enums"]["quiz_status"] | null
          tenant_id: string
          time_limit_minutes: number | null
          title: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          created_by: string
          description?: string | null
          id?: string
          max_attempts?: number | null
          module_id?: string | null
          pass_percentage?: number | null
          show_results?: boolean | null
          shuffle_questions?: boolean | null
          status?: Database["public"]["Enums"]["quiz_status"] | null
          tenant_id: string
          time_limit_minutes?: number | null
          title: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          created_by?: string
          description?: string | null
          id?: string
          max_attempts?: number | null
          module_id?: string | null
          pass_percentage?: number | null
          show_results?: boolean | null
          shuffle_questions?: boolean | null
          status?: Database["public"]["Enums"]["quiz_status"] | null
          tenant_id?: string
          time_limit_minutes?: number | null
          title?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "quizzes_module_id_fkey"
            columns: ["module_id"]
            isOneToOne: false
            referencedRelation: "modules"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quizzes_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quizzes_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      referral_income: {
        Row: {
          academic_year: string | null
          commission_amount: number
          commission_rate: number | null
          created_at: string
          created_by: string | null
          currency: string
          id: string
          intake: string | null
          notes: string | null
          payment_method: string | null
          payment_reference: string | null
          payment_status: string
          programme: string
          received_amount: number | null
          received_date: string | null
          referral_date: string
          student_id: string | null
          student_name: string
          tenant_id: string | null
          university_id: string | null
          university_name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          academic_year?: string | null
          commission_amount?: number
          commission_rate?: number | null
          created_at?: string
          created_by?: string | null
          currency?: string
          id?: string
          intake?: string | null
          notes?: string | null
          payment_method?: string | null
          payment_reference?: string | null
          payment_status?: string
          programme: string
          received_amount?: number | null
          received_date?: string | null
          referral_date?: string
          student_id?: string | null
          student_name: string
          tenant_id?: string | null
          university_id?: string | null
          university_name: string
          updated_at?: string
        }
        Update: {
          academic_year?: string | null
          commission_amount?: number
          commission_rate?: number | null
          created_at?: string
          created_by?: string | null
          currency?: string
          id?: string
          intake?: string | null
          notes?: string | null
          payment_method?: string | null
          payment_reference?: string | null
          payment_status?: string
          programme?: string
          received_amount?: number | null
          received_date?: string | null
          referral_date?: string
          student_id?: string | null
          student_name?: string
          tenant_id?: string | null
          university_id?: string | null
          university_name?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "referral_income_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "referral_income_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "referral_income_university_id_fkey"
            columns: ["university_id"]
            isOneToOne: false
            referencedRelation: "partner_universities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "referral_income_university_id_fkey"
            columns: ["university_id"]
            isOneToOne: false
            referencedRelation: "partner_universities_public"
            referencedColumns: ["id"]
          },
        ]
      }
      regulatory_requirements: {
        Row: {
          active: boolean
          applies_to: string
          category: string
          evidence_types: NonNullable<Json>
          framework: string
          id: string
          mandatory: boolean
          requirement_code: string
          source_url: string | null
          source_version: string | null
          tenant_id: string
          title: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          applies_to?: string
          category: string
          evidence_types?: NonNullable<Json>
          framework: string
          id?: string
          mandatory?: boolean
          requirement_code: string
          source_url?: string | null
          source_version?: string | null
          tenant_id: string
          title: string
        }
        Update: {
          active?: boolean
          applies_to?: string
          category?: string
          evidence_types?: NonNullable<Json>
          framework?: string
          id?: string
          mandatory?: boolean
          requirement_code?: string
          source_url?: string | null
          source_version?: string | null
          tenant_id?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "regulatory_requirements_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "regulatory_requirements_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      residential_bookings: {
        Row: {
          check_in_at: string | null
          check_out_at: string | null
          created_at: string
          dietary_requirements: string | null
          emergency_contact_name: string | null
          emergency_contact_phone: string | null
          id: string
          meal_plan: string
          residential_week_id: string
          room_type: string
          special_needs: string | null
          status: string
          student_id: string
          tenant_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          check_in_at?: string | null
          check_out_at?: string | null
          created_at?: string
          dietary_requirements?: string | null
          emergency_contact_name?: string | null
          emergency_contact_phone?: string | null
          id?: string
          meal_plan?: string
          residential_week_id: string
          room_type?: string
          special_needs?: string | null
          status?: string
          student_id: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          check_in_at?: string | null
          check_out_at?: string | null
          created_at?: string
          dietary_requirements?: string | null
          emergency_contact_name?: string | null
          emergency_contact_phone?: string | null
          id?: string
          meal_plan?: string
          residential_week_id?: string
          room_type?: string
          special_needs?: string | null
          status?: string
          student_id?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "residential_bookings_residential_week_id_fkey"
            columns: ["residential_week_id"]
            isOneToOne: false
            referencedRelation: "residential_weeks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "residential_bookings_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "residential_bookings_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      residential_excursions: {
        Row: {
          capacity: number | null
          destination: string
          emergency_notes: string | null
          ends_at: string
          excursion_type: string
          id: string
          included_in_week: boolean
          optional_fee: number | null
          residential_week_id: string
          risk_assessment_reference: string | null
          staff_lead_id: string | null
          starts_at: string
          status: string
          tenant_id: string
          title: string
          transport_plan: string | null
        }
        ComputedFields: never
        Insert: {
          capacity?: number | null
          destination: string
          emergency_notes?: string | null
          ends_at: string
          excursion_type: string
          id?: string
          included_in_week?: boolean
          optional_fee?: number | null
          residential_week_id: string
          risk_assessment_reference?: string | null
          staff_lead_id?: string | null
          starts_at: string
          status?: string
          tenant_id: string
          title: string
          transport_plan?: string | null
        }
        Update: {
          capacity?: number | null
          destination?: string
          emergency_notes?: string | null
          ends_at?: string
          excursion_type?: string
          id?: string
          included_in_week?: boolean
          optional_fee?: number | null
          residential_week_id?: string
          risk_assessment_reference?: string | null
          staff_lead_id?: string | null
          starts_at?: string
          status?: string
          tenant_id?: string
          title?: string
          transport_plan?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "residential_excursions_residential_week_id_fkey"
            columns: ["residential_week_id"]
            isOneToOne: false
            referencedRelation: "residential_weeks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "residential_excursions_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "residential_excursions_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      residential_sessions: {
        Row: {
          created_at: string
          description: string | null
          end_time: string
          id: string
          lecturer_id: string | null
          location: string | null
          max_attendees: number | null
          module_id: string | null
          residential_week_id: string
          session_type: string
          start_time: string
          tenant_id: string
          title: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          end_time: string
          id?: string
          lecturer_id?: string | null
          location?: string | null
          max_attendees?: number | null
          module_id?: string | null
          residential_week_id: string
          session_type?: string
          start_time: string
          tenant_id: string
          title: string
        }
        Update: {
          created_at?: string
          description?: string | null
          end_time?: string
          id?: string
          lecturer_id?: string | null
          location?: string | null
          max_attendees?: number | null
          module_id?: string | null
          residential_week_id?: string
          session_type?: string
          start_time?: string
          tenant_id?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "residential_sessions_module_id_fkey"
            columns: ["module_id"]
            isOneToOne: false
            referencedRelation: "modules"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "residential_sessions_residential_week_id_fkey"
            columns: ["residential_week_id"]
            isOneToOne: false
            referencedRelation: "residential_weeks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "residential_sessions_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "residential_sessions_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      residential_week_activities: {
        Row: {
          activity_type: string
          attendance_required: boolean
          capacity: number | null
          ends_at: string | null
          id: string
          metadata: NonNullable<Json>
          partner_id: string | null
          residential_week_id: string
          room_or_location: string | null
          starts_at: string | null
          tenant_id: string
          title: string
        }
        ComputedFields: never
        Insert: {
          activity_type: string
          attendance_required?: boolean
          capacity?: number | null
          ends_at?: string | null
          id?: string
          metadata?: NonNullable<Json>
          partner_id?: string | null
          residential_week_id: string
          room_or_location?: string | null
          starts_at?: string | null
          tenant_id: string
          title: string
        }
        Update: {
          activity_type?: string
          attendance_required?: boolean
          capacity?: number | null
          ends_at?: string | null
          id?: string
          metadata?: NonNullable<Json>
          partner_id?: string | null
          residential_week_id?: string
          room_or_location?: string | null
          starts_at?: string | null
          tenant_id?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "residential_week_activities_residential_week_id_fkey"
            columns: ["residential_week_id"]
            isOneToOne: false
            referencedRelation: "residential_weeks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "residential_week_activities_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "residential_week_activities_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      residential_weeks: {
        Row: {
          created_at: string
          end_date: string
          id: string
          location: string | null
          max_capacity: number | null
          semester: number
          start_date: string
          status: string
          tenant_id: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          end_date: string
          id?: string
          location?: string | null
          max_capacity?: number | null
          semester?: number
          start_date: string
          status?: string
          tenant_id: string
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          end_date?: string
          id?: string
          location?: string | null
          max_capacity?: number | null
          semester?: number
          start_date?: string
          status?: string
          tenant_id?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "residential_weeks_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "residential_weeks_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      resource_view_logs: {
        Row: {
          completed: boolean | null
          created_at: string
          duration_seconds: number | null
          ended_at: string | null
          id: string
          module_name: string | null
          resource_title: string
          resource_type: string
          started_at: string
          student_id: string
          tenant_id: string | null
        }
        ComputedFields: never
        Insert: {
          completed?: boolean | null
          created_at?: string
          duration_seconds?: number | null
          ended_at?: string | null
          id?: string
          module_name?: string | null
          resource_title: string
          resource_type?: string
          started_at?: string
          student_id: string
          tenant_id?: string | null
        }
        Update: {
          completed?: boolean | null
          created_at?: string
          duration_seconds?: number | null
          ended_at?: string | null
          id?: string
          module_name?: string | null
          resource_title?: string
          resource_type?: string
          started_at?: string
          student_id?: string
          tenant_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "resource_view_logs_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "resource_view_logs_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      scheduled_lectures: {
        Row: {
          academic_year: string
          change_reason: string
          cohort_reference: string | null
          color: string | null
          created_at: string
          day_of_week: number
          effective_from: string
          effective_until: string | null
          end_time: string
          id: string
          is_active: boolean
          lecturer_id: string
          module_id: string
          notes: string | null
          recurrence: string
          room: string | null
          semester: number
          start_time: string
          tenant_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          academic_year?: string
          change_reason?: string
          cohort_reference?: string | null
          color?: string | null
          created_at?: string
          day_of_week: number
          effective_from?: string
          effective_until?: string | null
          end_time: string
          id?: string
          is_active?: boolean
          lecturer_id: string
          module_id: string
          notes?: string | null
          recurrence?: string
          room?: string | null
          semester?: number
          start_time: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          academic_year?: string
          change_reason?: string
          cohort_reference?: string | null
          color?: string | null
          created_at?: string
          day_of_week?: number
          effective_from?: string
          effective_until?: string | null
          end_time?: string
          id?: string
          is_active?: boolean
          lecturer_id?: string
          module_id?: string
          notes?: string | null
          recurrence?: string
          room?: string | null
          semester?: number
          start_time?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "scheduled_lectures_module_id_fkey"
            columns: ["module_id"]
            isOneToOne: false
            referencedRelation: "modules"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "scheduled_lectures_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "scheduled_lectures_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      scholarship_funds: {
        Row: {
          active: boolean
          annual_budget_pkr: number
          committed_pkr: number
          created_at: string
          criteria: NonNullable<Json>
          ends_on: string | null
          id: string
          name: string
          sponsor_type: string
          starts_on: string | null
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          annual_budget_pkr?: number
          committed_pkr?: number
          created_at?: string
          criteria?: NonNullable<Json>
          ends_on?: string | null
          id?: string
          name: string
          sponsor_type: string
          starts_on?: string | null
          tenant_id: string
        }
        Update: {
          active?: boolean
          annual_budget_pkr?: number
          committed_pkr?: number
          created_at?: string
          criteria?: NonNullable<Json>
          ends_on?: string | null
          id?: string
          name?: string
          sponsor_type?: string
          starts_on?: string | null
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "scholarship_funds_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "scholarship_funds_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      school_departments: {
        Row: {
          active: boolean
          code: string
          head_user_id: string | null
          id: string
          name: string
          school_id: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          code: string
          head_user_id?: string | null
          id?: string
          name: string
          school_id: string
          tenant_id: string
        }
        Update: {
          active?: boolean
          code?: string
          head_user_id?: string | null
          id?: string
          name?: string
          school_id?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_departments_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "school_departments_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "school_departments_tenant_id_school_id_fkey"
            columns: ["tenant_id", "school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["tenant_id", "id"]
          },
        ]
      }
      school_tuition_subjects: {
        Row: {
          active: boolean
          exam_board: string | null
          id: string
          practical_required: boolean
          subject: string
          subject_group: string | null
          syllabus_version: string | null
          tenant_id: string
          track_id: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          exam_board?: string | null
          id?: string
          practical_required?: boolean
          subject: string
          subject_group?: string | null
          syllabus_version?: string | null
          tenant_id: string
          track_id: string
        }
        Update: {
          active?: boolean
          exam_board?: string | null
          id?: string
          practical_required?: boolean
          subject?: string
          subject_group?: string | null
          syllabus_version?: string | null
          tenant_id?: string
          track_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_tuition_subjects_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "school_tuition_subjects_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "school_tuition_subjects_track_id_fkey"
            columns: ["track_id"]
            isOneToOne: false
            referencedRelation: "school_tuition_tracks"
            referencedColumns: ["id"]
          },
        ]
      }
      school_tuition_tracks: {
        Row: {
          active: boolean
          city: string | null
          created_at: string
          curriculum_route: string
          delivery_modes: string[]
          grade: number
          id: string
          launch_phase: number
          stream: string | null
          tenant_id: string
          title: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          city?: string | null
          created_at?: string
          curriculum_route: string
          delivery_modes?: string[]
          grade: number
          id?: string
          launch_phase?: number
          stream?: string | null
          tenant_id: string
          title: string
        }
        Update: {
          active?: boolean
          city?: string | null
          created_at?: string
          curriculum_route?: string
          delivery_modes?: string[]
          grade?: number
          id?: string
          launch_phase?: number
          stream?: string | null
          tenant_id?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_tuition_tracks_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "school_tuition_tracks_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      schools: {
        Row: {
          active: boolean
          code: string
          description: string | null
          head_user_id: string | null
          id: string
          name: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          code: string
          description?: string | null
          head_user_id?: string | null
          id?: string
          name: string
          tenant_id: string
        }
        Update: {
          active?: boolean
          code?: string
          description?: string | null
          head_user_id?: string | null
          id?: string
          name?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "schools_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "schools_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      security_devices: {
        Row: {
          device_code: string
          device_type: string
          endpoint_reference: string | null
          id: string
          last_health_at: string | null
          metadata: NonNullable<Json>
          status: string
          tenant_id: string
          zone_id: string | null
        }
        ComputedFields: never
        Insert: {
          device_code: string
          device_type: string
          endpoint_reference?: string | null
          id?: string
          last_health_at?: string | null
          metadata?: NonNullable<Json>
          status?: string
          tenant_id: string
          zone_id?: string | null
        }
        Update: {
          device_code?: string
          device_type?: string
          endpoint_reference?: string | null
          id?: string
          last_health_at?: string | null
          metadata?: NonNullable<Json>
          status?: string
          tenant_id?: string
          zone_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "security_devices_zone_id_fkey"
            columns: ["zone_id"]
            isOneToOne: false
            referencedRelation: "centre_security_zones"
            referencedColumns: ["id"]
          },
        ]
      }
      security_incidents: {
        Row: {
          access_event_id: string | null
          camera_ids: string[]
          closed_at: string | null
          closed_by: string | null
          description: string | null
          id: string
          incident_type: string
          occurred_at: string
          reported_by: string | null
          resolution: string | null
          severity: string
          status: string
          tenant_id: string
          zone_id: string | null
        }
        ComputedFields: never
        Insert: {
          access_event_id?: string | null
          camera_ids?: string[]
          closed_at?: string | null
          closed_by?: string | null
          description?: string | null
          id?: string
          incident_type: string
          occurred_at?: string
          reported_by?: string | null
          resolution?: string | null
          severity?: string
          status?: string
          tenant_id: string
          zone_id?: string | null
        }
        Update: {
          access_event_id?: string | null
          camera_ids?: string[]
          closed_at?: string | null
          closed_by?: string | null
          description?: string | null
          id?: string
          incident_type?: string
          occurred_at?: string
          reported_by?: string | null
          resolution?: string | null
          severity?: string
          status?: string
          tenant_id?: string
          zone_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "security_incidents_access_event_id_fkey"
            columns: ["access_event_id"]
            isOneToOne: false
            referencedRelation: "centre_access_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "security_incidents_zone_id_fkey"
            columns: ["zone_id"]
            isOneToOne: false
            referencedRelation: "centre_security_zones"
            referencedColumns: ["id"]
          },
        ]
      }
      stemcoach_centre_links: {
        Row: {
          created_at: string
          status: string
          stemcoach_slug: string
          tenant_id: string
          valid_until: string | null
          verification_ref: string | null
          verified_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          status?: string
          stemcoach_slug: string
          tenant_id: string
          valid_until?: string | null
          verification_ref?: string | null
          verified_at?: string | null
        }
        Update: {
          created_at?: string
          status?: string
          stemcoach_slug?: string
          tenant_id?: string
          valid_until?: string | null
          verification_ref?: string | null
          verified_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "stemcoach_centre_links_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: true
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stemcoach_centre_links_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: true
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      student_ai_declarations: {
        Row: {
          declaration_text: string | null
          declared_at: string
          id: string
          prompts_or_notes: string | null
          purpose: string | null
          submission_attempt_id: string
          tenant_id: string
          tools: string[] | null
          used_ai: boolean
        }
        ComputedFields: never
        Insert: {
          declaration_text?: string | null
          declared_at?: string
          id?: string
          prompts_or_notes?: string | null
          purpose?: string | null
          submission_attempt_id: string
          tenant_id: string
          tools?: string[] | null
          used_ai: boolean
        }
        Update: {
          declaration_text?: string | null
          declared_at?: string
          id?: string
          prompts_or_notes?: string | null
          purpose?: string | null
          submission_attempt_id?: string
          tenant_id?: string
          tools?: string[] | null
          used_ai?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "student_ai_declarations_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_ai_declarations_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_ai_declarations_tenant_id_submission_attempt_id_fkey"
            columns: ["tenant_id", "submission_attempt_id"]
            isOneToOne: false
            referencedRelation: "submission_attempts"
            referencedColumns: ["tenant_id", "id"]
          },
        ]
      }
      student_enrolments: {
        Row: {
          application_id: string | null
          completed_at: string | null
          created_at: string
          enrolled_at: string
          id: string
          programme_id: string
          status: string
          student_id: string
          tenant_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          application_id?: string | null
          completed_at?: string | null
          created_at?: string
          enrolled_at?: string
          id?: string
          programme_id: string
          status?: string
          student_id: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          application_id?: string | null
          completed_at?: string | null
          created_at?: string
          enrolled_at?: string
          id?: string
          programme_id?: string
          status?: string
          student_id?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_enrolments_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "applications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_enrolments_programme_id_fkey"
            columns: ["programme_id"]
            isOneToOne: false
            referencedRelation: "programmes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_enrolments_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_enrolments_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      student_funding_applications: {
        Row: {
          approved_amount_pkr: number | null
          course_id: string | null
          created_at: string
          decision_reason: string | null
          declaration_accepted: boolean
          eligibility_answers: NonNullable<Json>
          funding_opportunity_id: string | null
          id: string
          requested_amount_pkr: number | null
          required_documents: NonNullable<Json>
          reviewed_at: string | null
          reviewed_by: string | null
          scholarship_fund_id: string | null
          status: string
          student_id: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          approved_amount_pkr?: number | null
          course_id?: string | null
          created_at?: string
          decision_reason?: string | null
          declaration_accepted?: boolean
          eligibility_answers?: NonNullable<Json>
          funding_opportunity_id?: string | null
          id?: string
          requested_amount_pkr?: number | null
          required_documents?: NonNullable<Json>
          reviewed_at?: string | null
          reviewed_by?: string | null
          scholarship_fund_id?: string | null
          status?: string
          student_id: string
          tenant_id: string
        }
        Update: {
          approved_amount_pkr?: number | null
          course_id?: string | null
          created_at?: string
          decision_reason?: string | null
          declaration_accepted?: boolean
          eligibility_answers?: NonNullable<Json>
          funding_opportunity_id?: string | null
          id?: string
          requested_amount_pkr?: number | null
          required_documents?: NonNullable<Json>
          reviewed_at?: string | null
          reviewed_by?: string | null
          scholarship_fund_id?: string | null
          status?: string
          student_id?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_funding_applications_tenant_id_course_id_fkey"
            columns: ["tenant_id", "course_id"]
            isOneToOne: false
            referencedRelation: "course_catalogue"
            referencedColumns: ["tenant_id", "id"]
          },
          {
            foreignKeyName: "student_funding_applications_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_funding_applications_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_funding_applications_tenant_id_funding_opportunity_fkey"
            columns: ["tenant_id", "funding_opportunity_id"]
            isOneToOne: false
            referencedRelation: "funding_opportunities"
            referencedColumns: ["tenant_id", "id"]
          },
          {
            foreignKeyName: "student_funding_applications_tenant_id_scholarship_fund_id_fkey"
            columns: ["tenant_id", "scholarship_fund_id"]
            isOneToOne: false
            referencedRelation: "scholarship_funds"
            referencedColumns: ["tenant_id", "id"]
          },
        ]
      }
      student_life_activities: {
        Row: {
          active: boolean
          activity_type: string
          capacity: number | null
          created_at: string
          description: string | null
          id: string
          name: string
          staff_lead_id: string | null
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          activity_type: string
          capacity?: number | null
          created_at?: string
          description?: string | null
          id?: string
          name: string
          staff_lead_id?: string | null
          tenant_id: string
        }
        Update: {
          active?: boolean
          activity_type?: string
          capacity?: number | null
          created_at?: string
          description?: string | null
          id?: string
          name?: string
          staff_lead_id?: string | null
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_life_activities_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_life_activities_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      study_tutor_usage: {
        Row: {
          daily_count: number
          minute_bucket: string
          minute_count: number
          usage_day: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          daily_count?: number
          minute_bucket: string
          minute_count?: number
          usage_day: string
          user_id: string
        }
        Update: {
          daily_count?: number
          minute_bucket?: string
          minute_count?: number
          usage_day?: string
          user_id?: string
        }
        Relationships: []
      }
      submission_attempts: {
        Row: {
          attempt_number: number
          content_hash: string | null
          deadline_at: string | null
          file_reference: string | null
          id: string
          is_late: boolean | null
          status: string
          submission_id: string
          submitted_at: string
          tenant_id: string
          word_count: number | null
        }
        ComputedFields: never
        Insert: {
          attempt_number: number
          content_hash?: string | null
          deadline_at?: string | null
          file_reference?: string | null
          id?: string
          is_late?: never
          status?: string
          submission_id: string
          submitted_at?: string
          tenant_id: string
          word_count?: number | null
        }
        Update: {
          attempt_number?: number
          content_hash?: string | null
          deadline_at?: string | null
          file_reference?: string | null
          id?: string
          is_late?: never
          status?: string
          submission_id?: string
          submitted_at?: string
          tenant_id?: string
          word_count?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "submission_attempts_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "submissions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "submission_attempts_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "submission_attempts_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      submissions: {
        Row: {
          assignment_id: string
          created_at: string
          feedback: string | null
          file_url: string | null
          grade: number | null
          graded_at: string | null
          graded_by: string | null
          id: string
          plagiarism_score: number | null
          status: string
          student_id: string
          student_name: string
          submitted_at: string
          tenant_id: string
          updated_at: string
          word_count: number | null
        }
        ComputedFields: never
        Insert: {
          assignment_id: string
          created_at?: string
          feedback?: string | null
          file_url?: string | null
          grade?: number | null
          graded_at?: string | null
          graded_by?: string | null
          id?: string
          plagiarism_score?: number | null
          status?: string
          student_id: string
          student_name: string
          submitted_at?: string
          tenant_id: string
          updated_at?: string
          word_count?: number | null
        }
        Update: {
          assignment_id?: string
          created_at?: string
          feedback?: string | null
          file_url?: string | null
          grade?: number | null
          graded_at?: string | null
          graded_by?: string | null
          id?: string
          plagiarism_score?: number | null
          status?: string
          student_id?: string
          student_name?: string
          submitted_at?: string
          tenant_id?: string
          updated_at?: string
          word_count?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "submissions_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "assignments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "submissions_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "submissions_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      teaching_assignments: {
        Row: {
          approved_by: string | null
          assignment_source: string
          cohort_reference: string | null
          created_at: string
          delivery_mode: string
          ends_at: string
          id: string
          lecturer_id: string
          module_id: string
          room_or_link: string | null
          starts_at: string
          status: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          approved_by?: string | null
          assignment_source?: string
          cohort_reference?: string | null
          created_at?: string
          delivery_mode?: string
          ends_at: string
          id?: string
          lecturer_id: string
          module_id: string
          room_or_link?: string | null
          starts_at: string
          status?: string
          tenant_id: string
        }
        Update: {
          approved_by?: string | null
          assignment_source?: string
          cohort_reference?: string | null
          created_at?: string
          delivery_mode?: string
          ends_at?: string
          id?: string
          lecturer_id?: string
          module_id?: string
          room_or_link?: string | null
          starts_at?: string
          status?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "teaching_assignments_module_id_fkey"
            columns: ["module_id"]
            isOneToOne: false
            referencedRelation: "modules"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teaching_assignments_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teaching_assignments_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      teams_class_templates: {
        Row: {
          active: boolean
          breakout: boolean
          camera_default: boolean
          class_mode: string
          id: string
          max_students: number | null
          mic_default: boolean
          min_students: number
          moderator_required: boolean
          name: string
          polls: boolean
          qna: boolean
          recording_default: boolean
          teams_brand_theme: string | null
          tenant_id: string
          transcript_default: boolean
          whiteboard: boolean
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          breakout?: boolean
          camera_default?: boolean
          class_mode: string
          id?: string
          max_students?: number | null
          mic_default?: boolean
          min_students?: number
          moderator_required?: boolean
          name: string
          polls?: boolean
          qna?: boolean
          recording_default?: boolean
          teams_brand_theme?: string | null
          tenant_id: string
          transcript_default?: boolean
          whiteboard?: boolean
        }
        Update: {
          active?: boolean
          breakout?: boolean
          camera_default?: boolean
          class_mode?: string
          id?: string
          max_students?: number | null
          mic_default?: boolean
          min_students?: number
          moderator_required?: boolean
          name?: string
          polls?: boolean
          qna?: boolean
          recording_default?: boolean
          teams_brand_theme?: string | null
          tenant_id?: string
          transcript_default?: boolean
          whiteboard?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "teams_class_templates_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teams_class_templates_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      tenant_domains: {
        Row: {
          created_at: string
          dns_records: Json | null
          domain: string
          domain_type: string
          id: string
          status: string
          tenant_id: string
          updated_at: string
          verified_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          dns_records?: Json | null
          domain: string
          domain_type: string
          id?: string
          status?: string
          tenant_id: string
          updated_at?: string
          verified_at?: string | null
        }
        Update: {
          created_at?: string
          dns_records?: Json | null
          domain?: string
          domain_type?: string
          id?: string
          status?: string
          tenant_id?: string
          updated_at?: string
          verified_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "tenant_domains_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tenant_domains_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      tenant_page_content: {
        Row: {
          content: NonNullable<Json>
          created_at: string
          id: string
          is_visible: boolean
          section_key: string
          sort_order: number
          tenant_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          content?: NonNullable<Json>
          created_at?: string
          id?: string
          is_visible?: boolean
          section_key: string
          sort_order?: number
          tenant_id: string
          updated_at?: string
        }
        Update: {
          content?: NonNullable<Json>
          created_at?: string
          id?: string
          is_visible?: boolean
          section_key?: string
          sort_order?: number
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tenant_page_content_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tenant_page_content_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      tenants: {
        Row: {
          accent_color: string | null
          brand_name: string | null
          created_at: string
          custom_domain: string | null
          id: string
          logo_url: string | null
          monthly_revenue: number | null
          name: string
          plan: Database["public"]["Enums"]["tenant_plan"]
          primary_color: string | null
          slug: string
          status: Database["public"]["Enums"]["tenant_status"]
          students_count: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          accent_color?: string | null
          brand_name?: string | null
          created_at?: string
          custom_domain?: string | null
          id?: string
          logo_url?: string | null
          monthly_revenue?: number | null
          name: string
          plan?: Database["public"]["Enums"]["tenant_plan"]
          primary_color?: string | null
          slug: string
          status?: Database["public"]["Enums"]["tenant_status"]
          students_count?: number | null
          updated_at?: string
        }
        Update: {
          accent_color?: string | null
          brand_name?: string | null
          created_at?: string
          custom_domain?: string | null
          id?: string
          logo_url?: string | null
          monthly_revenue?: number | null
          name?: string
          plan?: Database["public"]["Enums"]["tenant_plan"]
          primary_color?: string | null
          slug?: string
          status?: Database["public"]["Enums"]["tenant_status"]
          students_count?: number | null
          updated_at?: string
        }
        Relationships: []
      }
      transport_assignments: {
        Row: {
          created_at: string
          dropoff_stop: string | null
          id: string
          pickup_stop: string | null
          route_id: string
          status: string
          student_id: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          dropoff_stop?: string | null
          id?: string
          pickup_stop?: string | null
          route_id: string
          status?: string
          student_id: string
          tenant_id: string
        }
        Update: {
          created_at?: string
          dropoff_stop?: string | null
          id?: string
          pickup_stop?: string | null
          route_id?: string
          status?: string
          student_id?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "transport_assignments_route_id_fkey"
            columns: ["route_id"]
            isOneToOne: false
            referencedRelation: "transport_routes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transport_assignments_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transport_assignments_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      transport_routes: {
        Row: {
          created_at: string
          id: string
          route_name: string
          status: string
          stops: Json | null
          tenant_id: string
          updated_at: string
          vehicle_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          route_name: string
          status?: string
          stops?: Json | null
          tenant_id: string
          updated_at?: string
          vehicle_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          route_name?: string
          status?: string
          stops?: Json | null
          tenant_id?: string
          updated_at?: string
          vehicle_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "transport_routes_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transport_routes_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transport_routes_vehicle_id_fkey"
            columns: ["vehicle_id"]
            isOneToOne: false
            referencedRelation: "transport_vehicles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transport_routes_vehicle_id_fkey"
            columns: ["vehicle_id"]
            isOneToOne: false
            referencedRelation: "transport_vehicles_student"
            referencedColumns: ["id"]
          },
        ]
      }
      transport_vehicles: {
        Row: {
          capacity: number
          created_at: string
          current_lat: number | null
          current_lng: number | null
          driver_name: string | null
          driver_phone: string | null
          id: string
          last_location_update: string | null
          status: string
          tenant_id: string
          updated_at: string
          vehicle_number: string
          vehicle_type: string
        }
        ComputedFields: never
        Insert: {
          capacity?: number
          created_at?: string
          current_lat?: number | null
          current_lng?: number | null
          driver_name?: string | null
          driver_phone?: string | null
          id?: string
          last_location_update?: string | null
          status?: string
          tenant_id: string
          updated_at?: string
          vehicle_number: string
          vehicle_type?: string
        }
        Update: {
          capacity?: number
          created_at?: string
          current_lat?: number | null
          current_lng?: number | null
          driver_name?: string | null
          driver_phone?: string | null
          id?: string
          last_location_update?: string | null
          status?: string
          tenant_id?: string
          updated_at?: string
          vehicle_number?: string
          vehicle_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "transport_vehicles_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transport_vehicles_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      tuition_enrolments: {
        Row: {
          created_at: string
          ends_on: string | null
          fee_pkr: number | null
          guardian_user_id: string | null
          id: string
          package_type: string
          starts_on: string | null
          status: string
          student_id: string
          subject_ids: string[]
          tenant_id: string
          track_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          ends_on?: string | null
          fee_pkr?: number | null
          guardian_user_id?: string | null
          id?: string
          package_type?: string
          starts_on?: string | null
          status?: string
          student_id: string
          subject_ids?: string[]
          tenant_id: string
          track_id: string
        }
        Update: {
          created_at?: string
          ends_on?: string | null
          fee_pkr?: number | null
          guardian_user_id?: string | null
          id?: string
          package_type?: string
          starts_on?: string | null
          status?: string
          student_id?: string
          subject_ids?: string[]
          tenant_id?: string
          track_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tuition_enrolments_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tuition_enrolments_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tuition_enrolments_track_id_fkey"
            columns: ["track_id"]
            isOneToOne: false
            referencedRelation: "school_tuition_tracks"
            referencedColumns: ["id"]
          },
        ]
      }
      tuition_mock_exams: {
        Row: {
          delivery_mode: string
          duration_minutes: number | null
          id: string
          scheduled_at: string | null
          status: string
          subject_id: string
          tenant_id: string
          title: string
          total_marks: number | null
        }
        ComputedFields: never
        Insert: {
          delivery_mode?: string
          duration_minutes?: number | null
          id?: string
          scheduled_at?: string | null
          status?: string
          subject_id: string
          tenant_id: string
          title: string
          total_marks?: number | null
        }
        Update: {
          delivery_mode?: string
          duration_minutes?: number | null
          id?: string
          scheduled_at?: string | null
          status?: string
          subject_id?: string
          tenant_id?: string
          title?: string
          total_marks?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "tuition_mock_exams_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "school_tuition_subjects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tuition_mock_exams_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tuition_mock_exams_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      tuition_progress_snapshots: {
        Row: {
          attendance_pct: number | null
          created_at: string
          homework_pct: number | null
          id: string
          mock_pct: number | null
          period_end: string
          period_start: string
          quiz_pct: number | null
          strengths: NonNullable<Json>
          student_id: string
          subject_id: string
          teacher_comment: string | null
          tenant_id: string
          track_id: string
          weak_topics: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          attendance_pct?: number | null
          created_at?: string
          homework_pct?: number | null
          id?: string
          mock_pct?: number | null
          period_end: string
          period_start: string
          quiz_pct?: number | null
          strengths?: NonNullable<Json>
          student_id: string
          subject_id: string
          teacher_comment?: string | null
          tenant_id: string
          track_id: string
          weak_topics?: NonNullable<Json>
        }
        Update: {
          attendance_pct?: number | null
          created_at?: string
          homework_pct?: number | null
          id?: string
          mock_pct?: number | null
          period_end?: string
          period_start?: string
          quiz_pct?: number | null
          strengths?: NonNullable<Json>
          student_id?: string
          subject_id?: string
          teacher_comment?: string | null
          tenant_id?: string
          track_id?: string
          weak_topics?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "tuition_progress_snapshots_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "school_tuition_subjects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tuition_progress_snapshots_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tuition_progress_snapshots_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tuition_progress_snapshots_track_id_fkey"
            columns: ["track_id"]
            isOneToOne: false
            referencedRelation: "school_tuition_tracks"
            referencedColumns: ["id"]
          },
        ]
      }
      uni_aws_lab_broker: {
        Row: {
          checked_at: string | null
          created_at: string
          empty_checks: number
          fleet_name: string
          hold_until: string
          last_result: string | null
          lease: string | null
          lease_until: string | null
          next_check: string
          provider_user: string
          region: string
          session_id: string
          stack_name: string
          state: string
          student_id: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          checked_at?: string | null
          created_at?: string
          empty_checks?: number
          fleet_name: string
          hold_until: string
          last_result?: string | null
          lease?: string | null
          lease_until?: string | null
          next_check?: string
          provider_user: string
          region: string
          session_id: string
          stack_name: string
          state?: string
          student_id: string
          tenant_id: string
        }
        Update: {
          checked_at?: string | null
          created_at?: string
          empty_checks?: number
          fleet_name?: string
          hold_until?: string
          last_result?: string | null
          lease?: string | null
          lease_until?: string | null
          next_check?: string
          provider_user?: string
          region?: string
          session_id?: string
          stack_name?: string
          state?: string
          student_id?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "uni_aws_lab_broker_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: true
            referencedRelation: "lab_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      uni_aws_lab_worker_health: {
        Row: {
          checked_at: string
          fleet_name: string
          healthy: boolean
          region: string
          stack_name: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          checked_at: string
          fleet_name: string
          healthy: boolean
          region: string
          stack_name: string
          tenant_id: string
        }
        Update: {
          checked_at?: string
          fleet_name?: string
          healthy?: boolean
          region?: string
          stack_name?: string
          tenant_id?: string
        }
        Relationships: []
      }
      uni_calendar_audit: {
        Row: {
          action: string
          actor: string | null
          created_at: string
          details: NonNullable<Json>
          id: string
          session_id: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor?: string | null
          created_at?: string
          details?: NonNullable<Json>
          id?: string
          session_id: string
          tenant_id: string
        }
        Update: {
          action?: string
          actor?: string | null
          created_at?: string
          details?: NonNullable<Json>
          id?: string
          session_id?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "uni_calendar_audit_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "live_class_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      uni_calendar_jobs: {
        Row: {
          error_code: string | null
          lease: string | null
          refresh_requested: boolean
          requested_by: string
          revision: number
          session_id: string
          started_at: string | null
          status: string
          tenant_id: string
          updated_at: string
          verify_only: boolean
        }
        ComputedFields: never
        Insert: {
          error_code?: string | null
          lease?: string | null
          refresh_requested?: boolean
          requested_by: string
          revision?: number
          session_id: string
          started_at?: string | null
          status?: string
          tenant_id: string
          updated_at?: string
          verify_only?: boolean
        }
        Update: {
          error_code?: string | null
          lease?: string | null
          refresh_requested?: boolean
          requested_by?: string
          revision?: number
          session_id?: string
          started_at?: string | null
          status?: string
          tenant_id?: string
          updated_at?: string
          verify_only?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "uni_calendar_jobs_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: true
            referencedRelation: "live_class_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      uni_campaign_drafts: {
        Row: {
          audience: string
          body: string
          campaign_id: string
          consent_ref: string
          created_at: string
          created_by: string
          id: string
          name: string
          revision: number
          subject: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          audience: string
          body: string
          campaign_id: string
          consent_ref: string
          created_at?: string
          created_by?: string
          id?: string
          name: string
          revision: number
          subject: string
          tenant_id: string
        }
        Update: {
          audience?: string
          body?: string
          campaign_id?: string
          consent_ref?: string
          created_at?: string
          created_by?: string
          id?: string
          name?: string
          revision?: number
          subject?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "uni_campaign_drafts_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "uni_campaign_drafts_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      uni_campaign_reviews: {
        Row: {
          campaign_id: string
          decision: string
          draft_id: string
          id: string
          review_ref: string
          reviewed_at: string
          reviewed_by: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          campaign_id: string
          decision: string
          draft_id: string
          id?: string
          review_ref: string
          reviewed_at?: string
          reviewed_by?: string
          tenant_id: string
        }
        Update: {
          campaign_id?: string
          decision?: string
          draft_id?: string
          id?: string
          review_ref?: string
          reviewed_at?: string
          reviewed_by?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "uni_campaign_reviews_tenant_id_campaign_id_draft_id_fkey"
            columns: ["tenant_id", "campaign_id", "draft_id"]
            isOneToOne: false
            referencedRelation: "uni_campaign_drafts"
            referencedColumns: ["tenant_id", "campaign_id", "id"]
          },
        ]
      }
      uni_centre_feedback: {
        Row: {
          body: string
          created_at: string
          id: string
          proposed_by: string
          review_reference: string
          reviewed_at: string | null
          reviewed_by: string | null
          revision: number
          status: string
          tenant_id: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          id: string
          proposed_by: string
          review_reference?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          revision?: number
          status?: string
          tenant_id: string
          title: string
          updated_at?: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          proposed_by?: string
          review_reference?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          revision?: number
          status?: string
          tenant_id?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "uni_centre_feedback_proposed_by_fkey"
            columns: ["proposed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "uni_centre_feedback_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "uni_centre_feedback_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "uni_centre_feedback_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      uni_centre_feedback_events: {
        Row: {
          actor_id: string
          created_at: string
          feedback_id: string
          id: string
          reference: string
          revision: number
          status: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          actor_id: string
          created_at?: string
          feedback_id: string
          id?: string
          reference: string
          revision: number
          status: string
          tenant_id: string
        }
        Update: {
          actor_id?: string
          created_at?: string
          feedback_id?: string
          id?: string
          reference?: string
          revision?: number
          status?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "uni_centre_feedback_events_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "uni_centre_feedback_events_feedback_id_fkey"
            columns: ["feedback_id"]
            isOneToOne: false
            referencedRelation: "uni_centre_feedback"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "uni_centre_feedback_events_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "uni_centre_feedback_events_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      uni_classroom_device_audit: {
        Row: {
          action: string
          actor: string
          after_state: NonNullable<Json>
          before_state: Json | null
          created_at: string
          device_id: string
          id: string
          lesson_id: string | null
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor: string
          after_state: NonNullable<Json>
          before_state?: Json | null
          created_at?: string
          device_id: string
          id?: string
          lesson_id?: string | null
          tenant_id: string
        }
        Update: {
          action?: string
          actor?: string
          after_state?: NonNullable<Json>
          before_state?: Json | null
          created_at?: string
          device_id?: string
          id?: string
          lesson_id?: string | null
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "uni_classroom_device_audit_device_id_fkey"
            columns: ["device_id"]
            isOneToOne: false
            referencedRelation: "uni_classroom_devices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "uni_classroom_device_audit_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "live_class_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      uni_classroom_devices: {
        Row: {
          asset_tag: string
          checked_at: string | null
          checked_by: string | null
          condition: string
          id: string
          kind: string
          label: string
          lifecycle: string
          note: string
          revision: number
          room_name: string
          tenant_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          asset_tag: string
          checked_at?: string | null
          checked_by?: string | null
          condition?: string
          id?: string
          kind: string
          label: string
          lifecycle?: string
          note?: string
          revision?: number
          room_name: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          asset_tag?: string
          checked_at?: string | null
          checked_by?: string | null
          condition?: string
          id?: string
          kind?: string
          label?: string
          lifecycle?: string
          note?: string
          revision?: number
          room_name?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      uni_classroom_host_assignments: {
        Row: {
          assigned_by: string
          checks: NonNullable<Json>
          ends_at: string
          host_id: string
          lesson_id: string
          note: string
          revision: number
          room_name: string
          starts_at: string
          state: string
          tenant_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assigned_by: string
          checks?: NonNullable<Json>
          ends_at: string
          host_id: string
          lesson_id: string
          note?: string
          revision?: number
          room_name: string
          starts_at: string
          state?: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          assigned_by?: string
          checks?: NonNullable<Json>
          ends_at?: string
          host_id?: string
          lesson_id?: string
          note?: string
          revision?: number
          room_name?: string
          starts_at?: string
          state?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "uni_classroom_host_assignments_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: true
            referencedRelation: "live_class_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      uni_classroom_host_audit: {
        Row: {
          action: string
          actor: string
          after_state: NonNullable<Json>
          before_state: Json | null
          created_at: string
          id: string
          lesson_id: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor: string
          after_state: NonNullable<Json>
          before_state?: Json | null
          created_at?: string
          id?: string
          lesson_id: string
          tenant_id: string
        }
        Update: {
          action?: string
          actor?: string
          after_state?: NonNullable<Json>
          before_state?: Json | null
          created_at?: string
          id?: string
          lesson_id?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "uni_classroom_host_audit_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "live_class_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      uni_corporate_events: {
        Row: {
          action: string
          actor: string
          created_at: string
          id: string
          offer_id: string
          references_used: string[]
          revision: number
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor: string
          created_at?: string
          id?: string
          offer_id: string
          references_used: string[]
          revision: number
          tenant_id: string
        }
        Update: {
          action?: string
          actor?: string
          created_at?: string
          id?: string
          offer_id?: string
          references_used?: string[]
          revision?: number
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "uni_corporate_events_tenant_id_offer_id_fkey"
            columns: ["tenant_id", "offer_id"]
            isOneToOne: false
            referencedRelation: "corporate_course_offers"
            referencedColumns: ["tenant_id", "id"]
          },
        ]
      }
      uni_course_creators: {
        Row: {
          assigned_by: string
          centre: string
          changed_at: string
          enabled: boolean
          member: string
          module_id: string
        }
        ComputedFields: never
        Insert: {
          assigned_by: string
          centre: string
          changed_at?: string
          enabled: boolean
          member: string
          module_id: string
        }
        Update: {
          assigned_by?: string
          centre?: string
          changed_at?: string
          enabled?: boolean
          member?: string
          module_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "uni_course_creators_member_fkey"
            columns: ["member"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "uni_course_creators_module_id_fkey"
            columns: ["module_id"]
            isOneToOne: false
            referencedRelation: "modules"
            referencedColumns: ["id"]
          },
        ]
      }
      uni_course_drafts: {
        Row: {
          author: string
          body: string
          centre: string
          feedback: string | null
          id: string
          module_id: string
          reviewer: string | null
          revision: number
          stage: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          author: string
          body: string
          centre: string
          feedback?: string | null
          id?: string
          module_id: string
          reviewer?: string | null
          revision?: number
          stage: string
          title: string
          updated_at?: string
        }
        Update: {
          author?: string
          body?: string
          centre?: string
          feedback?: string | null
          id?: string
          module_id?: string
          reviewer?: string | null
          revision?: number
          stage?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "uni_course_drafts_module_id_fkey"
            columns: ["module_id"]
            isOneToOne: false
            referencedRelation: "modules"
            referencedColumns: ["id"]
          },
        ]
      }
      uni_device_loan: {
        Row: {
          centre: string
          cleared_at: string | null
          cleared_by: string | null
          device: string
          due_at: string
          id: string
          issued_at: string
          issued_by: string
          learner: string
          returned_at: string | null
          returned_by: string | null
        }
        ComputedFields: never
        Insert: {
          centre: string
          cleared_at?: string | null
          cleared_by?: string | null
          device: string
          due_at: string
          id?: string
          issued_at?: string
          issued_by: string
          learner: string
          returned_at?: string | null
          returned_by?: string | null
        }
        Update: {
          centre?: string
          cleared_at?: string | null
          cleared_by?: string | null
          device?: string
          due_at?: string
          id?: string
          issued_at?: string
          issued_by?: string
          learner?: string
          returned_at?: string | null
          returned_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "uni_device_loan_device_fkey"
            columns: ["device"]
            isOneToOne: false
            referencedRelation: "uni_classroom_devices"
            referencedColumns: ["id"]
          },
        ]
      }
      uni_factory_delivery_gate: {
        Row: {
          approval_reference: string
          enabled: boolean
          enabled_at: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          approval_reference: string
          enabled?: boolean
          enabled_at?: string
          tenant_id: string
        }
        Update: {
          approval_reference?: string
          enabled?: boolean
          enabled_at?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "uni_factory_delivery_gate_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: true
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "uni_factory_delivery_gate_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: true
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      uni_feedback_snippets: {
        Row: {
          body: string
          created_at: string
          id: string
          owner_id: string
          tenant_id: string
          title: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          id?: string
          owner_id?: string
          tenant_id?: string
          title: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          owner_id?: string
          tenant_id?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "uni_feedback_snippets_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "uni_feedback_snippets_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      uni_franchise_commercial_records: {
        Row: {
          amount_minor: number
          basis: string
          created_at: string
          created_by: string
          ends_on: string | null
          id: string
          plan_id: string
          record_kind: string
          record_ref: string
          starts_on: string | null
          tenant_id: string
          version: number
        }
        ComputedFields: never
        Insert: {
          amount_minor?: number
          basis: string
          created_at?: string
          created_by?: string
          ends_on?: string | null
          id?: string
          plan_id: string
          record_kind: string
          record_ref: string
          starts_on?: string | null
          tenant_id: string
          version: number
        }
        Update: {
          amount_minor?: number
          basis?: string
          created_at?: string
          created_by?: string
          ends_on?: string | null
          id?: string
          plan_id?: string
          record_kind?: string
          record_ref?: string
          starts_on?: string | null
          tenant_id?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "uni_franchise_commercial_records_tenant_id_plan_id_fkey"
            columns: ["tenant_id", "plan_id"]
            isOneToOne: false
            referencedRelation: "uni_franchise_plans"
            referencedColumns: ["tenant_id", "id"]
          },
        ]
      }
      uni_franchise_delivery_reviews: {
        Row: {
          decision: string
          delivery_id: string
          id: string
          plan_id: string
          request_id: string
          review_ref: string
          reviewed_at: string
          reviewed_by: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          decision: string
          delivery_id: string
          id?: string
          plan_id: string
          request_id: string
          review_ref: string
          reviewed_at?: string
          reviewed_by?: string
          tenant_id: string
        }
        Update: {
          decision?: string
          delivery_id?: string
          id?: string
          plan_id?: string
          request_id?: string
          review_ref?: string
          reviewed_at?: string
          reviewed_by?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "uni_franchise_delivery_review_tenant_id_plan_id_request_id_fkey"
            columns: ["tenant_id", "plan_id", "request_id", "delivery_id"]
            isOneToOne: false
            referencedRelation: "uni_franchise_service_deliveries"
            referencedColumns: ["tenant_id", "plan_id", "request_id", "id"]
          },
        ]
      }
      uni_franchise_document_reviews: {
        Row: {
          decision: string
          document_id: string
          id: string
          plan_id: string
          review_ref: string
          reviewed_at: string
          reviewed_by: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          decision: string
          document_id: string
          id?: string
          plan_id: string
          review_ref: string
          reviewed_at?: string
          reviewed_by?: string
          tenant_id: string
        }
        Update: {
          decision?: string
          document_id?: string
          id?: string
          plan_id?: string
          review_ref?: string
          reviewed_at?: string
          reviewed_by?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "uni_franchise_document_review_tenant_id_plan_id_document_i_fkey"
            columns: ["tenant_id", "plan_id", "document_id"]
            isOneToOne: false
            referencedRelation: "uni_franchise_documents"
            referencedColumns: ["tenant_id", "plan_id", "id"]
          },
        ]
      }
      uni_franchise_document_scans: {
        Row: {
          content_sha256: string
          document_id: string
          id: string
          object_version: string
          plan_id: string
          result: string
          scan_ref: string
          scanned_at: string
          submission_id: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          content_sha256: string
          document_id: string
          id?: string
          object_version: string
          plan_id: string
          result: string
          scan_ref: string
          scanned_at?: string
          submission_id: string
          tenant_id: string
        }
        Update: {
          content_sha256?: string
          document_id?: string
          id?: string
          object_version?: string
          plan_id?: string
          result?: string
          scan_ref?: string
          scanned_at?: string
          submission_id?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "uni_franchise_document_scans_tenant_id_plan_id_document_id_fkey"
            columns: ["tenant_id", "plan_id", "document_id", "submission_id"]
            isOneToOne: false
            referencedRelation: "uni_franchise_document_submissions"
            referencedColumns: ["tenant_id", "plan_id", "document_id", "id"]
          },
        ]
      }
      uni_franchise_document_submissions: {
        Row: {
          created_at: string
          created_by: string
          document_id: string
          id: string
          plan_id: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string
          document_id: string
          id?: string
          plan_id: string
          tenant_id: string
        }
        Update: {
          created_at?: string
          created_by?: string
          document_id?: string
          id?: string
          plan_id?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "uni_franchise_document_submis_tenant_id_plan_id_document_i_fkey"
            columns: ["tenant_id", "plan_id", "document_id"]
            isOneToOne: false
            referencedRelation: "uni_franchise_documents"
            referencedColumns: ["tenant_id", "plan_id", "id"]
          },
        ]
      }
      uni_franchise_document_withdrawals: {
        Row: {
          created_at: string
          created_by: string
          document_id: string
          evidence_ref: string
          id: string
          plan_id: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string
          document_id: string
          evidence_ref: string
          id?: string
          plan_id: string
          tenant_id: string
        }
        Update: {
          created_at?: string
          created_by?: string
          document_id?: string
          evidence_ref?: string
          id?: string
          plan_id?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "uni_franchise_document_withdr_tenant_id_plan_id_document_i_fkey"
            columns: ["tenant_id", "plan_id", "document_id"]
            isOneToOne: false
            referencedRelation: "uni_franchise_documents"
            referencedColumns: ["tenant_id", "plan_id", "id"]
          },
        ]
      }
      uni_franchise_documents: {
        Row: {
          created_at: string
          created_by: string
          declared_bytes: number
          declared_sha256: string
          evidence_ref: string
          id: string
          kind: string
          object_path: string | null
          plan_id: string
          request_key: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string
          declared_bytes: number
          declared_sha256: string
          evidence_ref: string
          id?: string
          kind: string
          object_path?: never
          plan_id: string
          request_key: string
          tenant_id: string
        }
        Update: {
          created_at?: string
          created_by?: string
          declared_bytes?: number
          declared_sha256?: string
          evidence_ref?: string
          id?: string
          kind?: string
          object_path?: never
          plan_id?: string
          request_key?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "uni_franchise_documents_tenant_id_plan_id_fkey"
            columns: ["tenant_id", "plan_id"]
            isOneToOne: false
            referencedRelation: "uni_franchise_plans"
            referencedColumns: ["tenant_id", "id"]
          },
        ]
      }
      uni_franchise_evidence: {
        Row: {
          check_key: string
          created_at: string
          created_by: string
          evidence_ref: string
          id: string
          plan_id: string
          tenant_id: string
          valid_until: string
        }
        ComputedFields: never
        Insert: {
          check_key: string
          created_at?: string
          created_by?: string
          evidence_ref: string
          id?: string
          plan_id: string
          tenant_id: string
          valid_until: string
        }
        Update: {
          check_key?: string
          created_at?: string
          created_by?: string
          evidence_ref?: string
          id?: string
          plan_id?: string
          tenant_id?: string
          valid_until?: string
        }
        Relationships: [
          {
            foreignKeyName: "uni_franchise_evidence_tenant_id_plan_id_fkey"
            columns: ["tenant_id", "plan_id"]
            isOneToOne: false
            referencedRelation: "uni_franchise_plans"
            referencedColumns: ["tenant_id", "id"]
          },
        ]
      }
      uni_franchise_monthly_returns: {
        Row: {
          agent_minor: number | null
          classroom_minor: number
          consultancy_minor: number
          created_at: string
          created_by: string
          evidence_ref: string
          hr_minor: number
          hybrid_minor: number
          id: string
          lecturer_minor: number
          month_start: string
          online_eligible_minor: number | null
          online_excluded_minor: number
          online_minor: number
          online_refunds_minor: number
          other_minor: number
          physical_eligible_minor: number | null
          physical_excluded_minor: number
          physical_refunds_minor: number
          plan_id: string
          rent_minor: number
          revision: number
          royalty_minor: number | null
          staff_minor: number
          tenant_id: string
          utilities_minor: number
        }
        ComputedFields: never
        Insert: {
          agent_minor?: never
          classroom_minor: number
          consultancy_minor: number
          created_at?: string
          created_by?: string
          evidence_ref: string
          hr_minor: number
          hybrid_minor: number
          id?: string
          lecturer_minor: number
          month_start: string
          online_eligible_minor?: never
          online_excluded_minor: number
          online_minor: number
          online_refunds_minor: number
          other_minor: number
          physical_eligible_minor?: never
          physical_excluded_minor: number
          physical_refunds_minor: number
          plan_id: string
          rent_minor: number
          revision: number
          royalty_minor?: never
          staff_minor: number
          tenant_id: string
          utilities_minor: number
        }
        Update: {
          agent_minor?: never
          classroom_minor?: number
          consultancy_minor?: number
          created_at?: string
          created_by?: string
          evidence_ref?: string
          hr_minor?: number
          hybrid_minor?: number
          id?: string
          lecturer_minor?: number
          month_start?: string
          online_eligible_minor?: never
          online_excluded_minor?: number
          online_minor?: number
          online_refunds_minor?: number
          other_minor?: number
          physical_eligible_minor?: never
          physical_excluded_minor?: number
          physical_refunds_minor?: number
          plan_id?: string
          rent_minor?: number
          revision?: number
          royalty_minor?: never
          staff_minor?: number
          tenant_id?: string
          utilities_minor?: number
        }
        Relationships: [
          {
            foreignKeyName: "uni_franchise_monthly_returns_tenant_id_plan_id_fkey"
            columns: ["tenant_id", "plan_id"]
            isOneToOne: false
            referencedRelation: "uni_franchise_plans"
            referencedColumns: ["tenant_id", "id"]
          },
        ]
      }
      uni_franchise_plans: {
        Row: {
          centre_gross_minor: number
          city: string
          compliance_ref: string
          consultancy_minor: number
          created_at: string
          created_by: string
          deposit_minor: number
          head_end: string | null
          head_start: string | null
          hr_minor: number
          id: string
          jurisdiction: string
          landlord_ref: string
          lecturer_minor: number
          legal_ref: string
          online_referrals_minor: number
          operator_name: string
          other_minor: number
          package: string
          pass_through_minor: number
          property_model: string
          refunds_minor: number
          rent_minor: number
          review_status: string
          revision: number
          setup_minor: number
          staff_minor: number
          sub_end: string | null
          sub_start: string | null
          taxes_minor: number
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          centre_gross_minor: number
          city: string
          compliance_ref?: string
          consultancy_minor: number
          created_at?: string
          created_by?: string
          deposit_minor: number
          head_end?: string | null
          head_start?: string | null
          hr_minor: number
          id?: string
          jurisdiction: string
          landlord_ref?: string
          lecturer_minor: number
          legal_ref?: string
          online_referrals_minor: number
          operator_name: string
          other_minor: number
          package: string
          pass_through_minor: number
          property_model: string
          refunds_minor: number
          rent_minor: number
          review_status?: string
          revision: number
          setup_minor: number
          staff_minor: number
          sub_end?: string | null
          sub_start?: string | null
          taxes_minor: number
          tenant_id: string
        }
        Update: {
          centre_gross_minor?: number
          city?: string
          compliance_ref?: string
          consultancy_minor?: number
          created_at?: string
          created_by?: string
          deposit_minor?: number
          head_end?: string | null
          head_start?: string | null
          hr_minor?: number
          id?: string
          jurisdiction?: string
          landlord_ref?: string
          lecturer_minor?: number
          legal_ref?: string
          online_referrals_minor?: number
          operator_name?: string
          other_minor?: number
          package?: string
          pass_through_minor?: number
          property_model?: string
          refunds_minor?: number
          rent_minor?: number
          review_status?: string
          revision?: number
          setup_minor?: number
          staff_minor?: number
          sub_end?: string | null
          sub_start?: string | null
          taxes_minor?: number
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "uni_franchise_plans_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "uni_franchise_plans_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      uni_franchise_return_reviews: {
        Row: {
          decision: string
          id: string
          plan_id: string
          return_id: string
          review_ref: string
          reviewed_at: string
          reviewed_by: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          decision: string
          id?: string
          plan_id: string
          return_id: string
          review_ref: string
          reviewed_at?: string
          reviewed_by?: string
          tenant_id: string
        }
        Update: {
          decision?: string
          id?: string
          plan_id?: string
          return_id?: string
          review_ref?: string
          reviewed_at?: string
          reviewed_by?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "uni_franchise_return_reviews_tenant_id_plan_id_return_id_fkey"
            columns: ["tenant_id", "plan_id", "return_id"]
            isOneToOne: false
            referencedRelation: "uni_franchise_monthly_returns"
            referencedColumns: ["tenant_id", "plan_id", "id"]
          },
        ]
      }
      uni_franchise_reviews: {
        Row: {
          decision: string
          id: string
          plan_id: string
          review_ref: string
          reviewed_at: string
          reviewed_by: string
          submission_id: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          decision: string
          id?: string
          plan_id: string
          review_ref: string
          reviewed_at?: string
          reviewed_by?: string
          submission_id: string
          tenant_id: string
        }
        Update: {
          decision?: string
          id?: string
          plan_id?: string
          review_ref?: string
          reviewed_at?: string
          reviewed_by?: string
          submission_id?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "uni_franchise_reviews_tenant_id_plan_id_submission_id_fkey"
            columns: ["tenant_id", "plan_id", "submission_id"]
            isOneToOne: false
            referencedRelation: "uni_franchise_evidence"
            referencedColumns: ["tenant_id", "plan_id", "id"]
          },
        ]
      }
      uni_franchise_service_acceptances: {
        Row: {
          created_at: string
          created_by: string
          decision: string
          evidence_ref: string
          id: string
          plan_id: string
          quote_id: string
          request_id: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string
          decision: string
          evidence_ref: string
          id?: string
          plan_id: string
          quote_id: string
          request_id: string
          tenant_id: string
        }
        Update: {
          created_at?: string
          created_by?: string
          decision?: string
          evidence_ref?: string
          id?: string
          plan_id?: string
          quote_id?: string
          request_id?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "uni_franchise_service_accepta_tenant_id_plan_id_request_id_fkey"
            columns: ["tenant_id", "plan_id", "request_id"]
            isOneToOne: false
            referencedRelation: "uni_franchise_service_requests"
            referencedColumns: ["tenant_id", "plan_id", "id"]
          },
          {
            foreignKeyName: "uni_franchise_service_acceptances_quote_id_fkey"
            columns: ["quote_id"]
            isOneToOne: false
            referencedRelation: "uni_franchise_service_reviews"
            referencedColumns: ["id"]
          },
        ]
      }
      uni_franchise_service_deliveries: {
        Row: {
          acceptance_id: string
          actual_minutes: number
          actual_students: number
          charge_minor: number | null
          created_at: string
          created_by: string
          evidence_ref: string
          id: string
          plan_id: string
          rate_minor: number
          request_id: string
          service_kind: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          acceptance_id: string
          actual_minutes: number
          actual_students: number
          charge_minor?: never
          created_at?: string
          created_by?: string
          evidence_ref: string
          id?: string
          plan_id: string
          rate_minor: number
          request_id: string
          service_kind: string
          tenant_id: string
        }
        Update: {
          acceptance_id?: string
          actual_minutes?: number
          actual_students?: number
          charge_minor?: never
          created_at?: string
          created_by?: string
          evidence_ref?: string
          id?: string
          plan_id?: string
          rate_minor?: number
          request_id?: string
          service_kind?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "uni_franchise_service_deliver_tenant_id_plan_id_request_id_fkey"
            columns: ["tenant_id", "plan_id", "request_id", "acceptance_id"]
            isOneToOne: false
            referencedRelation: "uni_franchise_service_acceptances"
            referencedColumns: ["tenant_id", "plan_id", "request_id", "id"]
          },
        ]
      }
      uni_franchise_service_requests: {
        Row: {
          active_students: number
          created_at: string
          created_by: string
          id: string
          period_end: string
          period_start: string
          plan_id: string
          programme_id: string | null
          programme_title: string | null
          request_ref: string
          requested_minutes: number
          requested_students: number
          service_kind: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          active_students: number
          created_at?: string
          created_by: string
          id: string
          period_end: string
          period_start: string
          plan_id: string
          programme_id?: string | null
          programme_title?: string | null
          request_ref: string
          requested_minutes: number
          requested_students: number
          service_kind: string
          tenant_id: string
        }
        Update: {
          active_students?: number
          created_at?: string
          created_by?: string
          id?: string
          period_end?: string
          period_start?: string
          plan_id?: string
          programme_id?: string | null
          programme_title?: string | null
          request_ref?: string
          requested_minutes?: number
          requested_students?: number
          service_kind?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "uni_franchise_service_requests_programme_id_fkey"
            columns: ["programme_id"]
            isOneToOne: false
            referencedRelation: "programmes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "uni_franchise_service_requests_tenant_id_plan_id_fkey"
            columns: ["tenant_id", "plan_id"]
            isOneToOne: false
            referencedRelation: "uni_franchise_plans"
            referencedColumns: ["tenant_id", "id"]
          },
        ]
      }
      uni_franchise_service_reviews: {
        Row: {
          decision: string
          id: string
          plan_id: string
          quoted_minor: number
          rate_minor: number
          request_id: string
          review_ref: string
          reviewed_at: string
          reviewed_by: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          decision: string
          id?: string
          plan_id: string
          quoted_minor: number
          rate_minor: number
          request_id: string
          review_ref: string
          reviewed_at?: string
          reviewed_by: string
          tenant_id: string
        }
        Update: {
          decision?: string
          id?: string
          plan_id?: string
          quoted_minor?: number
          rate_minor?: number
          request_id?: string
          review_ref?: string
          reviewed_at?: string
          reviewed_by?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "uni_franchise_service_reviews_tenant_id_plan_id_request_id_fkey"
            columns: ["tenant_id", "plan_id", "request_id"]
            isOneToOne: false
            referencedRelation: "uni_franchise_service_requests"
            referencedColumns: ["tenant_id", "plan_id", "id"]
          },
        ]
      }
      uni_ink: {
        Row: {
          centre: string
          learner: string
          pages: NonNullable<Json>
          revision: number
          task: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          centre: string
          learner: string
          pages: NonNullable<Json>
          revision: number
          task: string
          updated_at?: string
        }
        Update: {
          centre?: string
          learner?: string
          pages?: NonNullable<Json>
          revision?: number
          task?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "uni_ink_task_fkey"
            columns: ["task"]
            isOneToOne: false
            referencedRelation: "unipathway_learning_tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      uni_ink_submissions: {
        Row: {
          attempt: string
          centre: string
          learner: string
          pages: NonNullable<Json>
          revision: number
          submitted_at: string
          task: string
        }
        ComputedFields: never
        Insert: {
          attempt: string
          centre: string
          learner: string
          pages: NonNullable<Json>
          revision: number
          submitted_at?: string
          task: string
        }
        Update: {
          attempt?: string
          centre?: string
          learner?: string
          pages?: NonNullable<Json>
          revision?: number
          submitted_at?: string
          task?: string
        }
        Relationships: [
          {
            foreignKeyName: "uni_ink_submissions_attempt_fkey"
            columns: ["attempt"]
            isOneToOne: true
            referencedRelation: "unipathway_learning_attempts"
            referencedColumns: ["id"]
          },
        ]
      }
      uni_integration_receipts: {
        Row: {
          event_id: string
          integration_id: string
          observed_at: string
          outcome: string
          provider: string
          reason: string
          received_at: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          event_id: string
          integration_id: string
          observed_at: string
          outcome: string
          provider: string
          reason: string
          received_at?: string
          tenant_id: string
        }
        Update: {
          event_id?: string
          integration_id?: string
          observed_at?: string
          outcome?: string
          provider?: string
          reason?: string
          received_at?: string
          tenant_id?: string
        }
        Relationships: []
      }
      uni_lab_subjects: {
        Row: {
          by_user: string
          changed_at: string
          enabled: boolean
          member: string
          persona: string
          subject: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          by_user: string
          changed_at?: string
          enabled: boolean
          member: string
          persona: string
          subject: string
          tenant_id: string
        }
        Update: {
          by_user?: string
          changed_at?: string
          enabled?: boolean
          member?: string
          persona?: string
          subject?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "uni_lab_subjects_member_fkey"
            columns: ["member"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      uni_learning_comments: {
        Row: {
          author: string
          body: string
          centre: string
          id: string
          kind: string
          learner: string
          personal: boolean
          sent_at: string
          target: string
          tutor: string
        }
        ComputedFields: never
        Insert: {
          author: string
          body: string
          centre: string
          id: string
          kind: string
          learner: string
          personal: boolean
          sent_at?: string
          target: string
          tutor: string
        }
        Update: {
          author?: string
          body?: string
          centre?: string
          id?: string
          kind?: string
          learner?: string
          personal?: boolean
          sent_at?: string
          target?: string
          tutor?: string
        }
        Relationships: []
      }
      uni_lesson_labs: {
        Row: {
          created_at: string
          created_by: string
          kind: string
          lab_id: string
          lesson_id: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          kind: string
          lab_id: string
          lesson_id: string
          tenant_id: string
        }
        Update: {
          created_at?: string
          created_by?: string
          kind?: string
          lab_id?: string
          lesson_id?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "uni_lesson_labs_lab_id_fkey"
            columns: ["lab_id"]
            isOneToOne: true
            referencedRelation: "interactive_lab_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "uni_lesson_labs_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "live_class_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      uni_link_sample: {
        Row: {
          centre: string
          latency_ms: number | null
          link: string
          loss: number
          observed_at: string
        }
        ComputedFields: never
        Insert: {
          centre: string
          latency_ms?: number | null
          link: string
          loss: number
          observed_at?: string
        }
        Update: {
          centre?: string
          latency_ms?: number | null
          link?: string
          loss?: number
          observed_at?: string
        }
        Relationships: []
      }
      uni_mail_alerts: {
        Row: {
          created_at: string
          id: string
          read_at: string | null
          thread_id: string
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          read_at?: string | null
          thread_id: string
          title: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          read_at?: string | null
          thread_id?: string
          title?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "uni_mail_alerts_thread_id_fkey"
            columns: ["thread_id"]
            isOneToOne: false
            referencedRelation: "uni_mail_threads"
            referencedColumns: ["id"]
          },
        ]
      }
      uni_mail_cursors: {
        Row: {
          cursor_url: string | null
          folder: string
          last_synced_at: string | null
          mailbox_id: string
        }
        ComputedFields: never
        Insert: {
          cursor_url?: string | null
          folder: string
          last_synced_at?: string | null
          mailbox_id: string
        }
        Update: {
          cursor_url?: string | null
          folder?: string
          last_synced_at?: string | null
          mailbox_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "uni_mail_cursors_mailbox_id_fkey"
            columns: ["mailbox_id"]
            isOneToOne: false
            referencedRelation: "uni_mailboxes"
            referencedColumns: ["id"]
          },
        ]
      }
      uni_mail_documents: {
        Row: {
          created_at: string
          id: string
          name: string
          object_path: string
          thread_id: string
          uploaded_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
          object_path: string
          thread_id: string
          uploaded_by?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          object_path?: string
          thread_id?: string
          uploaded_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "uni_mail_documents_thread_id_fkey"
            columns: ["thread_id"]
            isOneToOne: false
            referencedRelation: "uni_mail_threads"
            referencedColumns: ["id"]
          },
        ]
      }
      uni_mail_events: {
        Row: {
          actor_id: string | null
          created_at: string
          details: NonNullable<Json>
          event_type: string
          id: number
          thread_id: string
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          created_at?: string
          details?: NonNullable<Json>
          event_type: string
          id?: never
          thread_id: string
        }
        Update: {
          actor_id?: string | null
          created_at?: string
          details?: NonNullable<Json>
          event_type?: string
          id?: never
          thread_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "uni_mail_events_thread_id_fkey"
            columns: ["thread_id"]
            isOneToOne: false
            referencedRelation: "uni_mail_threads"
            referencedColumns: ["id"]
          },
        ]
      }
      uni_mail_members: {
        Row: {
          can_send: boolean
          mailbox_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          can_send?: boolean
          mailbox_id: string
          user_id: string
        }
        Update: {
          can_send?: boolean
          mailbox_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "uni_mail_members_mailbox_id_fkey"
            columns: ["mailbox_id"]
            isOneToOne: false
            referencedRelation: "uni_mailboxes"
            referencedColumns: ["id"]
          },
        ]
      }
      uni_mail_messages: {
        Row: {
          body_text: string
          cc_addresses: string[]
          created_at: string
          created_by: string | null
          direction: string
          from_address: string
          has_attachments: boolean
          id: string
          provider_at: string | null
          provider_id: string | null
          state: string
          thread_id: string
          to_addresses: string[]
        }
        ComputedFields: never
        Insert: {
          body_text: string
          cc_addresses?: string[]
          created_at?: string
          created_by?: string | null
          direction: string
          from_address: string
          has_attachments?: boolean
          id?: string
          provider_at?: string | null
          provider_id?: string | null
          state: string
          thread_id: string
          to_addresses: string[]
        }
        Update: {
          body_text?: string
          cc_addresses?: string[]
          created_at?: string
          created_by?: string | null
          direction?: string
          from_address?: string
          has_attachments?: boolean
          id?: string
          provider_at?: string | null
          provider_id?: string | null
          state?: string
          thread_id?: string
          to_addresses?: string[]
        }
        Relationships: [
          {
            foreignKeyName: "uni_mail_messages_thread_id_fkey"
            columns: ["thread_id"]
            isOneToOne: false
            referencedRelation: "uni_mail_threads"
            referencedColumns: ["id"]
          },
        ]
      }
      uni_mail_tasks: {
        Row: {
          assigned_to: string
          created_at: string
          due_at: string | null
          id: string
          status: string
          thread_id: string
          title: string
        }
        ComputedFields: never
        Insert: {
          assigned_to: string
          created_at?: string
          due_at?: string | null
          id?: string
          status?: string
          thread_id: string
          title: string
        }
        Update: {
          assigned_to?: string
          created_at?: string
          due_at?: string | null
          id?: string
          status?: string
          thread_id?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "uni_mail_tasks_thread_id_fkey"
            columns: ["thread_id"]
            isOneToOne: false
            referencedRelation: "uni_mail_threads"
            referencedColumns: ["id"]
          },
        ]
      }
      uni_mail_threads: {
        Row: {
          assigned_to: string | null
          created_at: string
          due_at: string | null
          id: string
          mailbox_id: string
          priority: string
          provider_conversation: string | null
          status: string
          subject: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assigned_to?: string | null
          created_at?: string
          due_at?: string | null
          id?: string
          mailbox_id: string
          priority?: string
          provider_conversation?: string | null
          status?: string
          subject: string
          updated_at?: string
        }
        Update: {
          assigned_to?: string | null
          created_at?: string
          due_at?: string | null
          id?: string
          mailbox_id?: string
          priority?: string
          provider_conversation?: string | null
          status?: string
          subject?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "uni_mail_threads_mailbox_id_fkey"
            columns: ["mailbox_id"]
            isOneToOne: false
            referencedRelation: "uni_mailboxes"
            referencedColumns: ["id"]
          },
        ]
      }
      uni_mailbox_events: {
        Row: {
          actor_id: string | null
          created_at: string
          details: NonNullable<Json>
          event_type: string
          id: number
          mailbox_id: string
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          created_at?: string
          details: NonNullable<Json>
          event_type: string
          id?: never
          mailbox_id: string
        }
        Update: {
          actor_id?: string | null
          created_at?: string
          details?: NonNullable<Json>
          event_type?: string
          id?: never
          mailbox_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "uni_mailbox_events_mailbox_id_fkey"
            columns: ["mailbox_id"]
            isOneToOne: false
            referencedRelation: "uni_mailboxes"
            referencedColumns: ["id"]
          },
        ]
      }
      uni_mailboxes: {
        Row: {
          address: string
          created_at: string
          enabled: boolean
          graph_user_id: string | null
          id: string
          provider: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          address: string
          created_at?: string
          enabled?: boolean
          graph_user_id?: string | null
          id?: string
          provider?: string
          tenant_id: string
        }
        Update: {
          address?: string
          created_at?: string
          enabled?: boolean
          graph_user_id?: string | null
          id?: string
          provider?: string
          tenant_id?: string
        }
        Relationships: []
      }
      uni_marking_draft_events: {
        Row: {
          attempt_id: string
          created_at: string
          id: string
          marker_id: string
          revision: number
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          attempt_id: string
          created_at?: string
          id?: string
          marker_id: string
          revision: number
          tenant_id: string
        }
        Update: {
          attempt_id?: string
          created_at?: string
          id?: string
          marker_id?: string
          revision?: number
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "uni_marking_draft_events_attempt_id_fkey"
            columns: ["attempt_id"]
            isOneToOne: false
            referencedRelation: "unipathway_assessment_attempts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "uni_marking_draft_events_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "uni_marking_draft_events_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      uni_marking_drafts: {
        Row: {
          attempt_id: string
          criteria: NonNullable<Json>
          feedback: string
          guidance: string
          marker_id: string
          revision: number
          tenant_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          attempt_id: string
          criteria?: NonNullable<Json>
          feedback?: string
          guidance?: string
          marker_id: string
          revision?: number
          tenant_id: string
          updated_at?: string
        }
        Update: {
          attempt_id?: string
          criteria?: NonNullable<Json>
          feedback?: string
          guidance?: string
          marker_id?: string
          revision?: number
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "uni_marking_drafts_attempt_id_fkey"
            columns: ["attempt_id"]
            isOneToOne: false
            referencedRelation: "unipathway_assessment_attempts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "uni_marking_drafts_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "uni_marking_drafts_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      uni_personal_books: {
        Row: {
          author: string
          centre: string
          pages: NonNullable<Json>
          persona: string
          revision: number
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          author: string
          centre: string
          pages: NonNullable<Json>
          persona: string
          revision: number
          title: string
          updated_at?: string
        }
        Update: {
          author?: string
          centre?: string
          pages?: NonNullable<Json>
          persona?: string
          revision?: number
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "uni_personal_books_profile_fkey"
            columns: ["author"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      uni_probe_principal: {
        Row: {
          centre: string
          login_name: unknown
        }
        ComputedFields: never
        Insert: {
          centre: string
          login_name: unknown
        }
        Update: {
          centre?: string
          login_name?: unknown
        }
        Relationships: []
      }
      uni_recruitment_evidence: {
        Row: {
          enquiry_id: string
          evidence_ref: string
          kind: string
          recorded_by: string
          reviewed_by: string | null
          revision: number
          state: string
          tenant_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          enquiry_id: string
          evidence_ref: string
          kind: string
          recorded_by: string
          reviewed_by?: string | null
          revision: number
          state: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          enquiry_id?: string
          evidence_ref?: string
          kind?: string
          recorded_by?: string
          reviewed_by?: string | null
          revision?: number
          state?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "uni_recruitment_evidence_enquiry_id_fkey"
            columns: ["enquiry_id"]
            isOneToOne: false
            referencedRelation: "uni_staff_recruitment_enquiries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "uni_recruitment_evidence_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "uni_recruitment_evidence_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      uni_recruitment_evidence_history: {
        Row: {
          actor_id: string
          created_at: string
          enquiry_id: string
          evidence_ref: string
          id: string
          kind: string
          revision: number
          state: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          actor_id: string
          created_at?: string
          enquiry_id: string
          evidence_ref: string
          id?: string
          kind: string
          revision: number
          state: string
          tenant_id: string
        }
        Update: {
          actor_id?: string
          created_at?: string
          enquiry_id?: string
          evidence_ref?: string
          id?: string
          kind?: string
          revision?: number
          state?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "uni_recruitment_evidence_history_enquiry_id_fkey"
            columns: ["enquiry_id"]
            isOneToOne: false
            referencedRelation: "uni_staff_recruitment_enquiries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "uni_recruitment_evidence_history_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "uni_recruitment_evidence_history_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      uni_session_register: {
        Row: {
          evidence_note: string
          evidence_source: string
          mark: string
          marked_at: string
          marked_by: string
          revision: number
          session_id: string
          student_id: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          evidence_note: string
          evidence_source: string
          mark: string
          marked_at?: string
          marked_by: string
          revision?: number
          session_id: string
          student_id: string
          tenant_id: string
        }
        Update: {
          evidence_note?: string
          evidence_source?: string
          mark?: string
          marked_at?: string
          marked_by?: string
          revision?: number
          session_id?: string
          student_id?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "uni_session_register_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "live_class_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      uni_session_register_audit: {
        Row: {
          actor: string
          created_at: string
          id: string
          next: NonNullable<Json>
          previous: Json | null
          session_id: string
          student_id: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          actor: string
          created_at?: string
          id?: string
          next: NonNullable<Json>
          previous?: Json | null
          session_id: string
          student_id: string
          tenant_id: string
        }
        Update: {
          actor?: string
          created_at?: string
          id?: string
          next?: NonNullable<Json>
          previous?: Json | null
          session_id?: string
          student_id?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "uni_session_register_audit_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "live_class_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      uni_staff_recruitment_audit: {
        Row: {
          actor_id: string
          created_at: string
          enquiry_id: string
          id: string
          new_status: string
          old_status: string
          revision: number
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          actor_id: string
          created_at?: string
          enquiry_id: string
          id?: string
          new_status: string
          old_status: string
          revision: number
          tenant_id: string
        }
        Update: {
          actor_id?: string
          created_at?: string
          enquiry_id?: string
          id?: string
          new_status?: string
          old_status?: string
          revision?: number
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "uni_staff_recruitment_audit_enquiry_id_fkey"
            columns: ["enquiry_id"]
            isOneToOne: false
            referencedRelation: "uni_staff_recruitment_enquiries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "uni_staff_recruitment_audit_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "uni_staff_recruitment_audit_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      uni_staff_recruitment_enquiries: {
        Row: {
          candidate_name: string
          candidate_profile: Json | null
          created_at: string
          email: string
          id: string
          message: string
          phone: string | null
          revision: number
          status: string
          tenant_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          candidate_name: string
          candidate_profile?: Json | null
          created_at?: string
          email: string
          id?: string
          message: string
          phone?: string | null
          revision?: number
          status?: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          candidate_name?: string
          candidate_profile?: Json | null
          created_at?: string
          email?: string
          id?: string
          message?: string
          phone?: string | null
          revision?: number
          status?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "uni_staff_recruitment_enquiries_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "uni_staff_recruitment_enquiries_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      uni_teaching_review_queue: {
        Row: {
          batch: string
          capacity: number
          created_at: string | null
          end_time: string
          lesson_sections: NonNullable<Json>
          module_code: string
          module_id: string
          module_title: string
          programme_code: string
          programme_id: string
          proposed_on: string
          room: string
          start_time: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          batch?: string
          capacity: number
          created_at?: string | null
          end_time: string
          lesson_sections: NonNullable<Json>
          module_code: string
          module_id: string
          module_title: string
          programme_code: string
          programme_id: string
          proposed_on: string
          room: string
          start_time: string
          tenant_id: string
        }
        Update: {
          batch?: string
          capacity?: number
          created_at?: string | null
          end_time?: string
          lesson_sections?: NonNullable<Json>
          module_code?: string
          module_id?: string
          module_title?: string
          programme_code?: string
          programme_id?: string
          proposed_on?: string
          room?: string
          start_time?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "uni_teaching_review_queue_module_id_fkey"
            columns: ["module_id"]
            isOneToOne: true
            referencedRelation: "modules"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "uni_teaching_review_queue_programme_id_fkey"
            columns: ["programme_id"]
            isOneToOne: false
            referencedRelation: "programmes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "uni_teaching_review_queue_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "uni_teaching_review_queue_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      uni_teams_attendance_imports: {
        Row: {
          error_code: string | null
          evidence: NonNullable<Json>
          imported_at: string | null
          lease: string | null
          requested_by: string
          session_id: string
          status: string
          tenant_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          error_code?: string | null
          evidence?: NonNullable<Json>
          imported_at?: string | null
          lease?: string | null
          requested_by: string
          session_id: string
          status: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          error_code?: string | null
          evidence?: NonNullable<Json>
          imported_at?: string | null
          lease?: string | null
          requested_by?: string
          session_id?: string
          status?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "uni_teams_attendance_imports_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: true
            referencedRelation: "live_class_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      unipathway_accreditation_cases: {
        Row: {
          application_reference: string | null
          created_at: string
          created_by: string | null
          decided_at: string | null
          evidence_reference: string | null
          id: string
          review_notes: string | null
          scheme: string
          status: string
          submitted_at: string | null
          tenant_id: string
          updated_at: string
          valid_until: string | null
          verified_by: string | null
        }
        ComputedFields: never
        Insert: {
          application_reference?: string | null
          created_at?: string
          created_by?: string | null
          decided_at?: string | null
          evidence_reference?: string | null
          id?: string
          review_notes?: string | null
          scheme: string
          status?: string
          submitted_at?: string | null
          tenant_id: string
          updated_at?: string
          valid_until?: string | null
          verified_by?: string | null
        }
        Update: {
          application_reference?: string | null
          created_at?: string
          created_by?: string | null
          decided_at?: string | null
          evidence_reference?: string | null
          id?: string
          review_notes?: string | null
          scheme?: string
          status?: string
          submitted_at?: string | null
          tenant_id?: string
          updated_at?: string
          valid_until?: string | null
          verified_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "unipathway_accreditation_cases_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "unipathway_accreditation_cases_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      unipathway_accreditation_events: {
        Row: {
          case_id: string
          changed_at: string
          changed_by: string | null
          evidence_reference: string | null
          from_status: string | null
          id: string
          tenant_id: string
          to_status: string
        }
        ComputedFields: never
        Insert: {
          case_id: string
          changed_at?: string
          changed_by?: string | null
          evidence_reference?: string | null
          from_status?: string | null
          id?: string
          tenant_id: string
          to_status: string
        }
        Update: {
          case_id?: string
          changed_at?: string
          changed_by?: string | null
          evidence_reference?: string | null
          from_status?: string | null
          id?: string
          tenant_id?: string
          to_status?: string
        }
        Relationships: [
          {
            foreignKeyName: "unipathway_accreditation_events_case_id_fkey"
            columns: ["case_id"]
            isOneToOne: false
            referencedRelation: "unipathway_accreditation_cases"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "unipathway_accreditation_events_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "unipathway_accreditation_events_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      unipathway_admission_handovers: {
        Row: {
          application_id: string
          approved_at: string
          approved_by: string
          decision_note: string
          enrolment_id: string
          programme_id: string
          student_id: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          application_id: string
          approved_at?: string
          approved_by: string
          decision_note: string
          enrolment_id: string
          programme_id: string
          student_id: string
          tenant_id: string
        }
        Update: {
          application_id?: string
          approved_at?: string
          approved_by?: string
          decision_note?: string
          enrolment_id?: string
          programme_id?: string
          student_id?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "unipathway_admission_handovers_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: true
            referencedRelation: "applications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "unipathway_admission_handovers_enrolment_id_fkey"
            columns: ["enrolment_id"]
            isOneToOne: true
            referencedRelation: "student_enrolments"
            referencedColumns: ["id"]
          },
        ]
      }
      unipathway_approved_tech_modules: {
        Row: {
          approved_at: string
          approved_by: string
          enabled: boolean
          evidence_reference: string
          module_id: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          approved_at?: string
          approved_by: string
          enabled?: boolean
          evidence_reference: string
          module_id: string
          tenant_id: string
        }
        Update: {
          approved_at?: string
          approved_by?: string
          enabled?: boolean
          evidence_reference?: string
          module_id?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "unipathway_approved_tech_modules_module_id_fkey"
            columns: ["module_id"]
            isOneToOne: true
            referencedRelation: "modules"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "unipathway_approved_tech_modules_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "unipathway_approved_tech_modules_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      unipathway_assessment_ai_drafts: {
        Row: {
          attempt_id: string
          created_at: string
          criteria_results: NonNullable<Json>
          feedback: string
          id: string
          missing_work: string
          model_name: string
          prompt_version: string
          requested_by: string
          rubric_version: string
          strengths: string
          suggested_raw_score: number | null
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          attempt_id: string
          created_at?: string
          criteria_results: NonNullable<Json>
          feedback?: string
          id?: string
          missing_work?: string
          model_name: string
          prompt_version: string
          requested_by: string
          rubric_version: string
          strengths?: string
          suggested_raw_score?: number | null
          tenant_id: string
        }
        Update: {
          attempt_id?: string
          created_at?: string
          criteria_results?: NonNullable<Json>
          feedback?: string
          id?: string
          missing_work?: string
          model_name?: string
          prompt_version?: string
          requested_by?: string
          rubric_version?: string
          strengths?: string
          suggested_raw_score?: number | null
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "unipathway_assessment_ai_drafts_attempt_id_fkey"
            columns: ["attempt_id"]
            isOneToOne: false
            referencedRelation: "unipathway_assessment_attempts"
            referencedColumns: ["id"]
          },
        ]
      }
      unipathway_assessment_allocations: {
        Row: {
          assigned_at: string
          assigned_by: string
          attempt_id: string
          marker_id: string
          qa_reviewer_id: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          assigned_at?: string
          assigned_by: string
          attempt_id: string
          marker_id: string
          qa_reviewer_id: string
          tenant_id: string
        }
        Update: {
          assigned_at?: string
          assigned_by?: string
          attempt_id?: string
          marker_id?: string
          qa_reviewer_id?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "unipathway_assessment_allocations_attempt_id_fkey"
            columns: ["attempt_id"]
            isOneToOne: true
            referencedRelation: "unipathway_assessment_attempts"
            referencedColumns: ["id"]
          },
        ]
      }
      unipathway_assessment_appeal_outcomes: {
        Row: {
          appeal_id: string
          approved: boolean
          approved_by: string
          decided_at: string
          final_outcome: string
          final_reasoning: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          appeal_id: string
          approved: boolean
          approved_by: string
          decided_at?: string
          final_outcome: string
          final_reasoning: string
          tenant_id: string
        }
        Update: {
          appeal_id?: string
          approved?: boolean
          approved_by?: string
          decided_at?: string
          final_outcome?: string
          final_reasoning?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "unipathway_assessment_appeal_outcomes_appeal_id_fkey"
            columns: ["appeal_id"]
            isOneToOne: true
            referencedRelation: "unipathway_assessment_appeals"
            referencedColumns: ["id"]
          },
        ]
      }
      unipathway_assessment_appeal_policies: {
        Row: {
          approved_at: string
          approved_by: string
          brief_id: string
          policy_reference: string
          tenant_id: string
          window_days: number
        }
        ComputedFields: never
        Insert: {
          approved_at?: string
          approved_by: string
          brief_id: string
          policy_reference: string
          tenant_id: string
          window_days: number
        }
        Update: {
          approved_at?: string
          approved_by?: string
          brief_id?: string
          policy_reference?: string
          tenant_id?: string
          window_days?: number
        }
        Relationships: [
          {
            foreignKeyName: "unipathway_assessment_appeal_policies_brief_id_fkey"
            columns: ["brief_id"]
            isOneToOne: true
            referencedRelation: "unipathway_assessment_briefs"
            referencedColumns: ["id"]
          },
        ]
      }
      unipathway_assessment_appeal_reviews: {
        Row: {
          appeal_id: string
          proposed_feedback: string | null
          proposed_raw_score: number | null
          reasoning: string
          recommendation: string
          reviewed_at: string
          reviewer_id: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          appeal_id: string
          proposed_feedback?: string | null
          proposed_raw_score?: number | null
          reasoning: string
          recommendation: string
          reviewed_at?: string
          reviewer_id: string
          tenant_id: string
        }
        Update: {
          appeal_id?: string
          proposed_feedback?: string | null
          proposed_raw_score?: number | null
          reasoning?: string
          recommendation?: string
          reviewed_at?: string
          reviewer_id?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "unipathway_assessment_appeal_reviews_appeal_id_fkey"
            columns: ["appeal_id"]
            isOneToOne: true
            referencedRelation: "unipathway_assessment_appeals"
            referencedColumns: ["id"]
          },
        ]
      }
      unipathway_assessment_appeals: {
        Row: {
          assigned_at: string | null
          assigned_by: string | null
          attempt_id: string
          brief_id: string
          details: string
          grounds: string
          id: string
          requested_at: string
          reviewer_id: string | null
          status: string
          student_id: string
          tenant_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assigned_at?: string | null
          assigned_by?: string | null
          attempt_id: string
          brief_id: string
          details: string
          grounds: string
          id?: string
          requested_at?: string
          reviewer_id?: string | null
          status?: string
          student_id: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          assigned_at?: string | null
          assigned_by?: string | null
          attempt_id?: string
          brief_id?: string
          details?: string
          grounds?: string
          id?: string
          requested_at?: string
          reviewer_id?: string | null
          status?: string
          student_id?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "unipathway_assessment_appeals_attempt_id_fkey"
            columns: ["attempt_id"]
            isOneToOne: true
            referencedRelation: "unipathway_assessment_released_results"
            referencedColumns: ["attempt_id"]
          },
          {
            foreignKeyName: "unipathway_assessment_appeals_brief_id_fkey"
            columns: ["brief_id"]
            isOneToOne: false
            referencedRelation: "unipathway_assessment_briefs"
            referencedColumns: ["id"]
          },
        ]
      }
      unipathway_assessment_attempts: {
        Row: {
          attempt_no: number
          brief_id: string
          evidence_text: string
          guidance_at: string | null
          id: string
          resubmission_guidance: string | null
          status: string
          student_id: string
          submission_request_id: string | null
          submitted_at: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          attempt_no: number
          brief_id: string
          evidence_text: string
          guidance_at?: string | null
          id?: string
          resubmission_guidance?: string | null
          status?: string
          student_id: string
          submission_request_id?: string | null
          submitted_at?: string
          tenant_id: string
        }
        Update: {
          attempt_no?: number
          brief_id?: string
          evidence_text?: string
          guidance_at?: string | null
          id?: string
          resubmission_guidance?: string | null
          status?: string
          student_id?: string
          submission_request_id?: string | null
          submitted_at?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "unipathway_assessment_attempts_brief_id_fkey"
            columns: ["brief_id"]
            isOneToOne: false
            referencedRelation: "unipathway_assessment_briefs"
            referencedColumns: ["id"]
          },
        ]
      }
      unipathway_assessment_briefs: {
        Row: {
          assessment_type: string
          created_at: string
          due_at: string
          id: string
          learning_outcomes: string
          lecturer_id: string
          max_attempts: number
          module_id: string
          penalty_points_per_resubmission: number
          policy_reference: string
          published_at: string | null
          published_by: string | null
          required_evidence: string
          rubric_version: string
          status: string
          student_expectations: string
          submission_cutoff: string
          teaching_date: string | null
          teaching_summary: string
          tenant_id: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assessment_type: string
          created_at?: string
          due_at: string
          id?: string
          learning_outcomes: string
          lecturer_id: string
          max_attempts?: number
          module_id: string
          penalty_points_per_resubmission?: number
          policy_reference: string
          published_at?: string | null
          published_by?: string | null
          required_evidence: string
          rubric_version?: string
          status?: string
          student_expectations: string
          submission_cutoff: string
          teaching_date?: string | null
          teaching_summary: string
          tenant_id: string
          title: string
          updated_at?: string
        }
        Update: {
          assessment_type?: string
          created_at?: string
          due_at?: string
          id?: string
          learning_outcomes?: string
          lecturer_id?: string
          max_attempts?: number
          module_id?: string
          penalty_points_per_resubmission?: number
          policy_reference?: string
          published_at?: string | null
          published_by?: string | null
          required_evidence?: string
          rubric_version?: string
          status?: string
          student_expectations?: string
          submission_cutoff?: string
          teaching_date?: string | null
          teaching_summary?: string
          tenant_id?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "unipathway_assessment_briefs_module_id_fkey"
            columns: ["module_id"]
            isOneToOne: false
            referencedRelation: "modules"
            referencedColumns: ["id"]
          },
        ]
      }
      unipathway_assessment_criteria: {
        Row: {
          brief_id: string
          criterion_code: string
          criterion_description: string
          display_order: number
          id: string
          learning_outcome: string
          max_points: number
          scoring_guidance: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          brief_id: string
          criterion_code: string
          criterion_description: string
          display_order: number
          id?: string
          learning_outcome: string
          max_points: number
          scoring_guidance: string
          tenant_id: string
        }
        Update: {
          brief_id?: string
          criterion_code?: string
          criterion_description?: string
          display_order?: number
          id?: string
          learning_outcome?: string
          max_points?: number
          scoring_guidance?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "unipathway_assessment_criteria_brief_id_fkey"
            columns: ["brief_id"]
            isOneToOne: false
            referencedRelation: "unipathway_assessment_briefs"
            referencedColumns: ["id"]
          },
        ]
      }
      unipathway_assessment_events: {
        Row: {
          actor_id: string
          attempt_id: string | null
          brief_id: string
          created_at: string
          detail: string | null
          event_type: string
          id: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          actor_id: string
          attempt_id?: string | null
          brief_id: string
          created_at?: string
          detail?: string | null
          event_type: string
          id?: string
          tenant_id: string
        }
        Update: {
          actor_id?: string
          attempt_id?: string | null
          brief_id?: string
          created_at?: string
          detail?: string | null
          event_type?: string
          id?: string
          tenant_id?: string
        }
        Relationships: []
      }
      unipathway_assessment_grade_amendments: {
        Row: {
          appeal_id: string
          approved_by: string
          attempt_id: string
          brief_id: string
          corrected_feedback: string
          corrected_final_score: number
          corrected_raw_score: number
          original_final_score: number
          original_raw_score: number
          recorded_at: string
          retained_penalty_points: number
          reviewer_id: string
          student_id: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          appeal_id: string
          approved_by: string
          attempt_id: string
          brief_id: string
          corrected_feedback: string
          corrected_final_score: number
          corrected_raw_score: number
          original_final_score: number
          original_raw_score: number
          recorded_at?: string
          retained_penalty_points: number
          reviewer_id: string
          student_id: string
          tenant_id: string
        }
        Update: {
          appeal_id?: string
          approved_by?: string
          attempt_id?: string
          brief_id?: string
          corrected_feedback?: string
          corrected_final_score?: number
          corrected_raw_score?: number
          original_final_score?: number
          original_raw_score?: number
          recorded_at?: string
          retained_penalty_points?: number
          reviewer_id?: string
          student_id?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "unipathway_assessment_grade_amendments_appeal_id_fkey"
            columns: ["appeal_id"]
            isOneToOne: true
            referencedRelation: "unipathway_assessment_appeals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "unipathway_assessment_grade_amendments_attempt_id_fkey"
            columns: ["attempt_id"]
            isOneToOne: true
            referencedRelation: "unipathway_assessment_released_results"
            referencedColumns: ["attempt_id"]
          },
        ]
      }
      unipathway_assessment_human_marks: {
        Row: {
          adjusted_score: number
          attempt_id: string
          criteria_scores: NonNullable<Json>
          feedback: string
          marked_at: string
          marker_id: string
          penalty_points: number
          raw_score: number
          revision: number
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          adjusted_score: number
          attempt_id: string
          criteria_scores: NonNullable<Json>
          feedback: string
          marked_at?: string
          marker_id: string
          penalty_points: number
          raw_score: number
          revision?: number
          tenant_id: string
        }
        Update: {
          adjusted_score?: number
          attempt_id?: string
          criteria_scores?: NonNullable<Json>
          feedback?: string
          marked_at?: string
          marker_id?: string
          penalty_points?: number
          raw_score?: number
          revision?: number
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "unipathway_assessment_human_marks_attempt_id_fkey"
            columns: ["attempt_id"]
            isOneToOne: true
            referencedRelation: "unipathway_assessment_attempts"
            referencedColumns: ["id"]
          },
        ]
      }
      unipathway_assessment_mark_history: {
        Row: {
          adjusted_score: number
          attempt_id: string
          criteria_scores: Json | null
          feedback: string | null
          id: string
          marked_at: string | null
          marker_id: string
          penalty_points: number
          raw_score: number
          recorded_at: string
          revision: number
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          adjusted_score: number
          attempt_id: string
          criteria_scores?: Json | null
          feedback?: string | null
          id?: string
          marked_at?: string | null
          marker_id: string
          penalty_points: number
          raw_score: number
          recorded_at?: string
          revision: number
          tenant_id: string
        }
        Update: {
          adjusted_score?: number
          attempt_id?: string
          criteria_scores?: Json | null
          feedback?: string | null
          id?: string
          marked_at?: string | null
          marker_id?: string
          penalty_points?: number
          raw_score?: number
          recorded_at?: string
          revision?: number
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "unipathway_assessment_mark_history_attempt_id_fkey"
            columns: ["attempt_id"]
            isOneToOne: false
            referencedRelation: "unipathway_assessment_attempts"
            referencedColumns: ["id"]
          },
        ]
      }
      unipathway_assessment_quality_decisions: {
        Row: {
          attempt_id: string
          decided_at: string
          decision: string
          id: string
          mark_revision: number
          rationale: string
          reviewer_id: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          attempt_id: string
          decided_at?: string
          decision: string
          id?: string
          mark_revision: number
          rationale: string
          reviewer_id: string
          tenant_id: string
        }
        Update: {
          attempt_id?: string
          decided_at?: string
          decision?: string
          id?: string
          mark_revision?: number
          rationale?: string
          reviewer_id?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "unipathway_assessment_quality_decisions_attempt_id_fkey"
            columns: ["attempt_id"]
            isOneToOne: false
            referencedRelation: "unipathway_assessment_attempts"
            referencedColumns: ["id"]
          },
        ]
      }
      unipathway_assessment_released_results: {
        Row: {
          approved_mark_revision: number
          attempt_id: string
          brief_id: string
          final_score: number
          penalty_points: number
          published_feedback: string
          raw_score: number
          released_at: string
          released_by: string
          student_id: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          approved_mark_revision: number
          attempt_id: string
          brief_id: string
          final_score: number
          penalty_points: number
          published_feedback: string
          raw_score: number
          released_at?: string
          released_by: string
          student_id: string
          tenant_id: string
        }
        Update: {
          approved_mark_revision?: number
          attempt_id?: string
          brief_id?: string
          final_score?: number
          penalty_points?: number
          published_feedback?: string
          raw_score?: number
          released_at?: string
          released_by?: string
          student_id?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "unipathway_assessment_released_results_attempt_id_fkey"
            columns: ["attempt_id"]
            isOneToOne: true
            referencedRelation: "unipathway_assessment_attempts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "unipathway_assessment_released_results_brief_id_fkey"
            columns: ["brief_id"]
            isOneToOne: false
            referencedRelation: "unipathway_assessment_briefs"
            referencedColumns: ["id"]
          },
        ]
      }
      unipathway_cctv_cameras: {
        Row: {
          created_at: string
          enabled: boolean
          id: string
          location: string
          name: string
          provider_camera_id: string
          security_live: boolean
          security_playback: boolean
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          enabled?: boolean
          id?: string
          location: string
          name: string
          provider_camera_id: string
          security_live?: boolean
          security_playback?: boolean
          tenant_id: string
        }
        Update: {
          created_at?: string
          enabled?: boolean
          id?: string
          location?: string
          name?: string
          provider_camera_id?: string
          security_live?: boolean
          security_playback?: boolean
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "unipathway_cctv_cameras_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "unipathway_cctv_cameras_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      unipathway_centre_onboarding: {
        Row: {
          city: string
          company_registration: string
          country: string
          documents: NonNullable<Json>
          tenant_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          city: string
          company_registration?: string
          country: string
          documents?: NonNullable<Json>
          tenant_id: string
          updated_at?: string
        }
        Update: {
          city?: string
          company_registration?: string
          country?: string
          documents?: NonNullable<Json>
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "unipathway_centre_onboarding_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: true
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "unipathway_centre_onboarding_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: true
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      unipathway_class_release_decisions: {
        Row: {
          approved_at: string
          approved_by: string
          session_id: string
          tenant_id: string
          urgent: boolean
          urgent_reason: string
        }
        ComputedFields: never
        Insert: {
          approved_at?: string
          approved_by: string
          session_id: string
          tenant_id: string
          urgent?: boolean
          urgent_reason: string
        }
        Update: {
          approved_at?: string
          approved_by?: string
          session_id?: string
          tenant_id?: string
          urgent?: boolean
          urgent_reason?: string
        }
        Relationships: [
          {
            foreignKeyName: "unipathway_class_release_decisions_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: true
            referencedRelation: "live_class_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "unipathway_class_release_decisions_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "unipathway_class_release_decisions_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      unipathway_course_offer_reviews: {
        Row: {
          course_key: string
          created_at: string
          evidence_reference: string
          id: string
          reviewed_by: string
          revision: number
          snapshot: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          course_key: string
          created_at?: string
          evidence_reference: string
          id?: string
          reviewed_by: string
          revision: number
          snapshot: NonNullable<Json>
        }
        Update: {
          course_key?: string
          created_at?: string
          evidence_reference?: string
          id?: string
          reviewed_by?: string
          revision?: number
          snapshot?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "unipathway_course_offer_reviews_course_key_fkey"
            columns: ["course_key"]
            isOneToOne: false
            referencedRelation: "unipathway_public_course_offers"
            referencedColumns: ["course_key"]
          },
        ]
      }
      unipathway_course_specifications: {
        Row: {
          authorisation_status: string
          board_key: string
          created_at: string
          created_by: string
          exam_session: string
          id: string
          module_id: string | null
          qualification_code: string
          qualification_title: string
          review_status: string
          reviewed_at: string | null
          reviewed_by: string | null
          specification_source_url: string
          specification_version: string
          subject: string
          syllabus_code: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          authorisation_status?: string
          board_key: string
          created_at?: string
          created_by: string
          exam_session: string
          id?: string
          module_id?: string | null
          qualification_code: string
          qualification_title: string
          review_status?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          specification_source_url: string
          specification_version: string
          subject: string
          syllabus_code: string
          tenant_id: string
        }
        Update: {
          authorisation_status?: string
          board_key?: string
          created_at?: string
          created_by?: string
          exam_session?: string
          id?: string
          module_id?: string | null
          qualification_code?: string
          qualification_title?: string
          review_status?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          specification_source_url?: string
          specification_version?: string
          subject?: string
          syllabus_code?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "unipathway_course_specifications_module_id_fkey"
            columns: ["module_id"]
            isOneToOne: false
            referencedRelation: "modules"
            referencedColumns: ["id"]
          },
        ]
      }
      unipathway_coursework_uploads: {
        Row: {
          attempt_id: string | null
          brief_id: string
          byte_size: number
          created_at: string
          file_name: string
          id: string
          mime_type: string
          storage_path: string
          student_id: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          attempt_id?: string | null
          brief_id: string
          byte_size: number
          created_at?: string
          file_name: string
          id?: string
          mime_type: string
          storage_path: string
          student_id: string
          tenant_id: string
        }
        Update: {
          attempt_id?: string | null
          brief_id?: string
          byte_size?: number
          created_at?: string
          file_name?: string
          id?: string
          mime_type?: string
          storage_path?: string
          student_id?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "unipathway_coursework_uploads_attempt_id_fkey"
            columns: ["attempt_id"]
            isOneToOne: false
            referencedRelation: "unipathway_assessment_attempts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "unipathway_coursework_uploads_brief_id_fkey"
            columns: ["brief_id"]
            isOneToOne: false
            referencedRelation: "unipathway_assessment_briefs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "unipathway_coursework_uploads_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "unipathway_coursework_uploads_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      unipathway_curriculum_reviews: {
        Row: {
          approval_evidence_reference: string | null
          approved_at: string | null
          approved_by: string | null
          assessment_evidence_reference: string | null
          awarding_body: string
          centre_permission_reference: string | null
          created_at: string
          created_by: string | null
          delivery_plan_reference: string | null
          id: string
          mapped_unit_count: number
          programme_id: string | null
          qualification_code: string
          qualification_source_url: string
          qualification_title: string
          required_unit_count: number
          review_status: string
          spec_version: string | null
          tenant_id: string
          trainer_evidence_reference: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          approval_evidence_reference?: string | null
          approved_at?: string | null
          approved_by?: string | null
          assessment_evidence_reference?: string | null
          awarding_body: string
          centre_permission_reference?: string | null
          created_at?: string
          created_by?: string | null
          delivery_plan_reference?: string | null
          id?: string
          mapped_unit_count?: number
          programme_id?: string | null
          qualification_code: string
          qualification_source_url: string
          qualification_title: string
          required_unit_count?: number
          review_status?: string
          spec_version?: string | null
          tenant_id: string
          trainer_evidence_reference?: string | null
          updated_at?: string
        }
        Update: {
          approval_evidence_reference?: string | null
          approved_at?: string | null
          approved_by?: string | null
          assessment_evidence_reference?: string | null
          awarding_body?: string
          centre_permission_reference?: string | null
          created_at?: string
          created_by?: string | null
          delivery_plan_reference?: string | null
          id?: string
          mapped_unit_count?: number
          programme_id?: string | null
          qualification_code?: string
          qualification_source_url?: string
          qualification_title?: string
          required_unit_count?: number
          review_status?: string
          spec_version?: string | null
          tenant_id?: string
          trainer_evidence_reference?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "unipathway_curriculum_reviews_programme_id_fkey"
            columns: ["programme_id"]
            isOneToOne: false
            referencedRelation: "programmes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "unipathway_curriculum_reviews_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "unipathway_curriculum_reviews_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      unipathway_curriculum_units: {
        Row: {
          approval_status: string
          created_at: string
          credits: number | null
          guided_learning_hours: number | null
          id: string
          lms_module_id: string | null
          material_manifest_reference: string | null
          review_id: string
          specification_source_url: string
          tenant_id: string
          unit_reference: string
          unit_title: string
        }
        ComputedFields: never
        Insert: {
          approval_status?: string
          created_at?: string
          credits?: number | null
          guided_learning_hours?: number | null
          id?: string
          lms_module_id?: string | null
          material_manifest_reference?: string | null
          review_id: string
          specification_source_url: string
          tenant_id: string
          unit_reference: string
          unit_title: string
        }
        Update: {
          approval_status?: string
          created_at?: string
          credits?: number | null
          guided_learning_hours?: number | null
          id?: string
          lms_module_id?: string | null
          material_manifest_reference?: string | null
          review_id?: string
          specification_source_url?: string
          tenant_id?: string
          unit_reference?: string
          unit_title?: string
        }
        Relationships: [
          {
            foreignKeyName: "unipathway_curriculum_units_lms_module_id_fkey"
            columns: ["lms_module_id"]
            isOneToOne: false
            referencedRelation: "modules"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "unipathway_curriculum_units_review_id_fkey"
            columns: ["review_id"]
            isOneToOne: false
            referencedRelation: "unipathway_curriculum_reviews"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "unipathway_curriculum_units_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "unipathway_curriculum_units_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      unipathway_employer_applications: {
        Row: {
          applicant_consent_at: string
          created_at: string
          id: string
          opportunity_id: string
          statement: string | null
          status: string
          student_id: string
          tenant_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          applicant_consent_at: string
          created_at?: string
          id?: string
          opportunity_id: string
          statement?: string | null
          status?: string
          student_id: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          applicant_consent_at?: string
          created_at?: string
          id?: string
          opportunity_id?: string
          statement?: string | null
          status?: string
          student_id?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "unipathway_employer_applications_opportunity_id_fkey"
            columns: ["opportunity_id"]
            isOneToOne: false
            referencedRelation: "unipathway_employer_opportunities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "unipathway_employer_applications_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "unipathway_employer_applications_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      unipathway_employer_memberships: {
        Row: {
          created_at: string
          id: string
          organisation_id: string
          role: string
          status: string
          tenant_id: string
          user_id: string
          verification_reference: string | null
          verified_at: string | null
          verified_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          organisation_id: string
          role?: string
          status?: string
          tenant_id: string
          user_id: string
          verification_reference?: string | null
          verified_at?: string | null
          verified_by?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          organisation_id?: string
          role?: string
          status?: string
          tenant_id?: string
          user_id?: string
          verification_reference?: string | null
          verified_at?: string | null
          verified_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "unipathway_employer_memberships_organisation_id_fkey"
            columns: ["organisation_id"]
            isOneToOne: false
            referencedRelation: "unipathway_employer_organisations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "unipathway_employer_memberships_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "unipathway_employer_memberships_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      unipathway_employer_opportunities: {
        Row: {
          application_deadline: string | null
          approved_at: string | null
          approved_by: string | null
          city: string | null
          country: string
          created_at: string
          created_by: string | null
          employer_display_name: string
          id: string
          opportunity_type: string
          organisation_id: string
          remote: boolean
          role_description: string
          safety_requirements: string | null
          status: string
          stipend_details: string | null
          tenant_id: string
          title: string
          updated_at: string
          verification_reference: string | null
        }
        ComputedFields: never
        Insert: {
          application_deadline?: string | null
          approved_at?: string | null
          approved_by?: string | null
          city?: string | null
          country?: string
          created_at?: string
          created_by?: string | null
          employer_display_name?: string
          id?: string
          opportunity_type: string
          organisation_id: string
          remote?: boolean
          role_description: string
          safety_requirements?: string | null
          status?: string
          stipend_details?: string | null
          tenant_id: string
          title: string
          updated_at?: string
          verification_reference?: string | null
        }
        Update: {
          application_deadline?: string | null
          approved_at?: string | null
          approved_by?: string | null
          city?: string | null
          country?: string
          created_at?: string
          created_by?: string | null
          employer_display_name?: string
          id?: string
          opportunity_type?: string
          organisation_id?: string
          remote?: boolean
          role_description?: string
          safety_requirements?: string | null
          status?: string
          stipend_details?: string | null
          tenant_id?: string
          title?: string
          updated_at?: string
          verification_reference?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "unipathway_employer_opportunities_organisation_id_fkey"
            columns: ["organisation_id"]
            isOneToOne: false
            referencedRelation: "unipathway_employer_organisations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "unipathway_employer_opportunities_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "unipathway_employer_opportunities_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      unipathway_employer_organisations: {
        Row: {
          city: string | null
          contact_reference: string | null
          created_at: string
          id: string
          name: string
          sector: string
          status: string
          tenant_id: string
          updated_at: string
          verification_reference: string | null
          verified_at: string | null
          verified_by: string | null
        }
        ComputedFields: never
        Insert: {
          city?: string | null
          contact_reference?: string | null
          created_at?: string
          id?: string
          name: string
          sector: string
          status?: string
          tenant_id: string
          updated_at?: string
          verification_reference?: string | null
          verified_at?: string | null
          verified_by?: string | null
        }
        Update: {
          city?: string | null
          contact_reference?: string | null
          created_at?: string
          id?: string
          name?: string
          sector?: string
          status?: string
          tenant_id?: string
          updated_at?: string
          verification_reference?: string | null
          verified_at?: string | null
          verified_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "unipathway_employer_organisations_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "unipathway_employer_organisations_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      unipathway_enquiry_quotas: {
        Row: {
          bucket_start: string
          digest: string
          hits: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          bucket_start: string
          digest: string
          hits?: number
          updated_at?: string
        }
        Update: {
          bucket_start?: string
          digest?: string
          hits?: number
          updated_at?: string
        }
        Relationships: []
      }
      unipathway_exam_syllabuses: {
        Row: {
          academic_session: string | null
          authorisation_evidence_reference: string | null
          authorisation_status: string
          authorised_at: string | null
          authorised_by: string | null
          awarding_body: string
          course_delivery_status: string
          created_at: string
          created_by: string | null
          curriculum_reviewed_at: string | null
          curriculum_reviewed_by: string | null
          exam_delivery: string
          examination: string
          family: string
          grading_model: string
          id: string
          internal_notes: string | null
          jurisdiction: string
          mock_exam_support: boolean
          module_id: string | null
          official_exam_registration_enabled: boolean
          qualification_level: string | null
          specification_source: string
          specification_version: string
          stream: string | null
          subject: string
          syllabus_code: string | null
          tenant_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          academic_session?: string | null
          authorisation_evidence_reference?: string | null
          authorisation_status?: string
          authorised_at?: string | null
          authorised_by?: string | null
          awarding_body: string
          course_delivery_status?: string
          created_at?: string
          created_by?: string | null
          curriculum_reviewed_at?: string | null
          curriculum_reviewed_by?: string | null
          exam_delivery?: string
          examination: string
          family: string
          grading_model: string
          id?: string
          internal_notes?: string | null
          jurisdiction?: string
          mock_exam_support?: boolean
          module_id?: string | null
          official_exam_registration_enabled?: boolean
          qualification_level?: string | null
          specification_source: string
          specification_version: string
          stream?: string | null
          subject: string
          syllabus_code?: string | null
          tenant_id: string
          updated_at?: string
        }
        Update: {
          academic_session?: string | null
          authorisation_evidence_reference?: string | null
          authorisation_status?: string
          authorised_at?: string | null
          authorised_by?: string | null
          awarding_body?: string
          course_delivery_status?: string
          created_at?: string
          created_by?: string | null
          curriculum_reviewed_at?: string | null
          curriculum_reviewed_by?: string | null
          exam_delivery?: string
          examination?: string
          family?: string
          grading_model?: string
          id?: string
          internal_notes?: string | null
          jurisdiction?: string
          mock_exam_support?: boolean
          module_id?: string | null
          official_exam_registration_enabled?: boolean
          qualification_level?: string | null
          specification_source?: string
          specification_version?: string
          stream?: string | null
          subject?: string
          syllabus_code?: string | null
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "unipathway_exam_syllabuses_module_id_fkey"
            columns: ["module_id"]
            isOneToOne: false
            referencedRelation: "modules"
            referencedColumns: ["id"]
          },
        ]
      }
      unipathway_facilities_assets: {
        Row: {
          asset_code: string
          category: string
          created_at: string
          created_by: string
          id: string
          location: string
          planned_inspection_date: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          asset_code: string
          category: string
          created_at?: string
          created_by?: string
          id?: string
          location: string
          planned_inspection_date: string
          tenant_id: string
        }
        Update: {
          asset_code?: string
          category?: string
          created_at?: string
          created_by?: string
          id?: string
          location?: string
          planned_inspection_date?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "unipathway_facilities_assets_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "unipathway_facilities_assets_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      unipathway_facilities_inspections: {
        Row: {
          asset_id: string
          id: string
          inspected_on: string
          next_due_date: string | null
          notes: string
          outcome: string
          recorded_at: string
          recorded_by: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          asset_id: string
          id?: string
          inspected_on: string
          next_due_date?: string | null
          notes: string
          outcome: string
          recorded_at?: string
          recorded_by?: string
          tenant_id: string
        }
        Update: {
          asset_id?: string
          id?: string
          inspected_on?: string
          next_due_date?: string | null
          notes?: string
          outcome?: string
          recorded_at?: string
          recorded_by?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "unipathway_facilities_inspections_tenant_id_asset_id_fkey"
            columns: ["tenant_id", "asset_id"]
            isOneToOne: false
            referencedRelation: "unipathway_facilities_assets"
            referencedColumns: ["tenant_id", "id"]
          },
        ]
      }
      unipathway_foundation_case_reviews: {
        Row: {
          financial_need_assessment: string
          id: string
          merit_assessment: string
          recommendation: string
          review_evidence_reference: string
          reviewed_at: string
          reviewer_id: string
          scholarship_case_id: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          financial_need_assessment: string
          id?: string
          merit_assessment: string
          recommendation: string
          review_evidence_reference: string
          reviewed_at?: string
          reviewer_id?: string
          scholarship_case_id: string
          tenant_id: string
        }
        Update: {
          financial_need_assessment?: string
          id?: string
          merit_assessment?: string
          recommendation?: string
          review_evidence_reference?: string
          reviewed_at?: string
          reviewer_id?: string
          scholarship_case_id?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "unipathway_foundation_case_reviews_scholarship_case_id_fkey"
            columns: ["scholarship_case_id"]
            isOneToOne: false
            referencedRelation: "unipathway_foundation_scholarship_cases"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "unipathway_foundation_case_reviews_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "unipathway_foundation_case_reviews_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      unipathway_foundation_programmes: {
        Row: {
          academic_year: string
          approved_internal_budget_pkr: number
          created_at: string
          created_by: string | null
          id: string
          name: string
          policy_reference: string | null
          status: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          academic_year: string
          approved_internal_budget_pkr?: number
          created_at?: string
          created_by?: string | null
          id?: string
          name: string
          policy_reference?: string | null
          status?: string
          tenant_id: string
        }
        Update: {
          academic_year?: string
          approved_internal_budget_pkr?: number
          created_at?: string
          created_by?: string | null
          id?: string
          name?: string
          policy_reference?: string | null
          status?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "unipathway_foundation_programmes_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "unipathway_foundation_programmes_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      unipathway_foundation_scholarship_cases: {
        Row: {
          academic_evidence_reference: string | null
          academic_score: number | null
          academic_stage: string
          age_category: string
          applicant_consent_reference: string | null
          applicant_reference: string
          applicant_requested_pkr: number
          applicant_user_id: string | null
          approved_at: string | null
          approved_by: string | null
          awarded_pkr: number
          created_at: string
          created_by: string | null
          exceptional_context_reference: string | null
          financial_evidence_reference: string | null
          financial_need_band: string | null
          guardian_consent_reference: string | null
          id: string
          independently_reviewed_by: string | null
          programme_id: string
          selection_notes: string | null
          selection_policy_reference: string | null
          status: string
          tenant_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          academic_evidence_reference?: string | null
          academic_score?: number | null
          academic_stage: string
          age_category: string
          applicant_consent_reference?: string | null
          applicant_reference: string
          applicant_requested_pkr: number
          applicant_user_id?: string | null
          approved_at?: string | null
          approved_by?: string | null
          awarded_pkr?: number
          created_at?: string
          created_by?: string | null
          exceptional_context_reference?: string | null
          financial_evidence_reference?: string | null
          financial_need_band?: string | null
          guardian_consent_reference?: string | null
          id?: string
          independently_reviewed_by?: string | null
          programme_id: string
          selection_notes?: string | null
          selection_policy_reference?: string | null
          status?: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          academic_evidence_reference?: string | null
          academic_score?: number | null
          academic_stage?: string
          age_category?: string
          applicant_consent_reference?: string | null
          applicant_reference?: string
          applicant_requested_pkr?: number
          applicant_user_id?: string | null
          approved_at?: string | null
          approved_by?: string | null
          awarded_pkr?: number
          created_at?: string
          created_by?: string | null
          exceptional_context_reference?: string | null
          financial_evidence_reference?: string | null
          financial_need_band?: string | null
          guardian_consent_reference?: string | null
          id?: string
          independently_reviewed_by?: string | null
          programme_id?: string
          selection_notes?: string | null
          selection_policy_reference?: string | null
          status?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "unipathway_foundation_scholarship_cases_programme_id_fkey"
            columns: ["programme_id"]
            isOneToOne: false
            referencedRelation: "unipathway_foundation_programmes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "unipathway_foundation_scholarship_cases_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "unipathway_foundation_scholarship_cases_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      unipathway_foundation_sponsorships: {
        Row: {
          created_at: string
          id: string
          pledge_pkr: number
          privacy_terms_reference: string | null
          programme_id: string
          receipt_reference: string | null
          sponsor_display_reference: string
          sponsor_type: string
          tenant_id: string
          verified_at: string | null
          verified_by: string | null
          verified_received_pkr: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          pledge_pkr: number
          privacy_terms_reference?: string | null
          programme_id: string
          receipt_reference?: string | null
          sponsor_display_reference: string
          sponsor_type: string
          tenant_id: string
          verified_at?: string | null
          verified_by?: string | null
          verified_received_pkr?: number
        }
        Update: {
          created_at?: string
          id?: string
          pledge_pkr?: number
          privacy_terms_reference?: string | null
          programme_id?: string
          receipt_reference?: string | null
          sponsor_display_reference?: string
          sponsor_type?: string
          tenant_id?: string
          verified_at?: string | null
          verified_by?: string | null
          verified_received_pkr?: number
        }
        Relationships: [
          {
            foreignKeyName: "unipathway_foundation_sponsorships_programme_id_fkey"
            columns: ["programme_id"]
            isOneToOne: false
            referencedRelation: "unipathway_foundation_programmes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "unipathway_foundation_sponsorships_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "unipathway_foundation_sponsorships_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      unipathway_funding_events: {
        Row: {
          changed_by: string
          created_at: string
          current: NonNullable<Json>
          id: string
          invoice_id: string
          note: string
          previous: Json | null
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          changed_by: string
          created_at?: string
          current: NonNullable<Json>
          id?: string
          invoice_id: string
          note: string
          previous?: Json | null
          tenant_id: string
        }
        Update: {
          changed_by?: string
          created_at?: string
          current?: NonNullable<Json>
          id?: string
          invoice_id?: string
          note?: string
          previous?: Json | null
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "unipathway_funding_events_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
        ]
      }
      unipathway_guardian_messages: {
        Row: {
          author_id: string
          body: string
          created_at: string
          id: string
          link_id: string
          request_id: string | null
        }
        ComputedFields: never
        Insert: {
          author_id: string
          body: string
          created_at?: string
          id?: string
          link_id: string
          request_id?: string | null
        }
        Update: {
          author_id?: string
          body?: string
          created_at?: string
          id?: string
          link_id?: string
          request_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "unipathway_guardian_messages_link_id_fkey"
            columns: ["link_id"]
            isOneToOne: false
            referencedRelation: "parent_student_links"
            referencedColumns: ["id"]
          },
        ]
      }
      unipathway_guardian_result_consents: {
        Row: {
          granted_at: string
          link_id: string
          student_id: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          granted_at?: string
          link_id: string
          student_id: string
          tenant_id: string
        }
        Update: {
          granted_at?: string
          link_id?: string
          student_id?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "unipathway_guardian_result_consents_link_id_fkey"
            columns: ["link_id"]
            isOneToOne: true
            referencedRelation: "parent_student_links"
            referencedColumns: ["id"]
          },
        ]
      }
      unipathway_guardian_scope_consents: {
        Row: {
          granted_at: string
          link_id: string
          scope: string
        }
        ComputedFields: never
        Insert: {
          granted_at?: string
          link_id: string
          scope: string
        }
        Update: {
          granted_at?: string
          link_id?: string
          scope?: string
        }
        Relationships: [
          {
            foreignKeyName: "unipathway_guardian_scope_consents_link_id_fkey"
            columns: ["link_id"]
            isOneToOne: false
            referencedRelation: "parent_student_links"
            referencedColumns: ["id"]
          },
        ]
      }
      unipathway_guided_audio: {
        Row: {
          playing: boolean
          position_seconds: number
          revision: number
          session_id: string
          storage_path: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          playing?: boolean
          position_seconds?: number
          revision?: number
          session_id: string
          storage_path: string
          title: string
          updated_at?: string
        }
        Update: {
          playing?: boolean
          position_seconds?: number
          revision?: number
          session_id?: string
          storage_path?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "unipathway_guided_audio_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: true
            referencedRelation: "live_class_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      unipathway_lab_code_activity: {
        Row: {
          action: string
          actor_id: string
          id: string
          occurred_at: string
          revision: number
          student_id: string
          task_id: string
          template_id: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id: string
          id?: string
          occurred_at?: string
          revision: number
          student_id: string
          task_id: string
          template_id: string
          tenant_id: string
        }
        Update: {
          action?: string
          actor_id?: string
          id?: string
          occurred_at?: string
          revision?: number
          student_id?: string
          task_id?: string
          template_id?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "unipathway_lab_code_activity_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "lab_tasks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "unipathway_lab_code_activity_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "lab_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      unipathway_lab_code_workspaces: {
        Row: {
          code: string
          reviewed_at: string | null
          reviewer_feedback: string | null
          reviewer_id: string | null
          revision: number
          status: string
          student_id: string
          submitted_at: string | null
          task_id: string
          template_id: string
          tenant_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          code?: string
          reviewed_at?: string | null
          reviewer_feedback?: string | null
          reviewer_id?: string | null
          revision?: number
          status?: string
          student_id: string
          submitted_at?: string | null
          task_id: string
          template_id: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          code?: string
          reviewed_at?: string | null
          reviewer_feedback?: string | null
          reviewer_id?: string | null
          revision?: number
          status?: string
          student_id?: string
          submitted_at?: string | null
          task_id?: string
          template_id?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "unipathway_lab_code_workspaces_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "lab_tasks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "unipathway_lab_code_workspaces_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "lab_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      unipathway_lab_launch_requests: {
        Row: {
          approved_at: string | null
          class_run_id: string | null
          error_code: string | null
          estimated_cost_gbp: number
          expires_at: string | null
          id: string
          mode: string
          provider_resource_reference: string | null
          requested_at: string
          started_at: string | null
          status: string
          stopped_at: string | null
          student_id: string
          template_id: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          class_run_id?: string | null
          error_code?: string | null
          estimated_cost_gbp?: number
          expires_at?: string | null
          id?: string
          mode: string
          provider_resource_reference?: string | null
          requested_at?: string
          started_at?: string | null
          status?: string
          stopped_at?: string | null
          student_id: string
          template_id: string
          tenant_id: string
        }
        Update: {
          approved_at?: string | null
          class_run_id?: string | null
          error_code?: string | null
          estimated_cost_gbp?: number
          expires_at?: string | null
          id?: string
          mode?: string
          provider_resource_reference?: string | null
          requested_at?: string
          started_at?: string | null
          status?: string
          stopped_at?: string | null
          student_id?: string
          template_id?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "unipathway_lab_launch_requests_class_run_id_fkey"
            columns: ["class_run_id"]
            isOneToOne: false
            referencedRelation: "lab_class_runs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "unipathway_lab_launch_requests_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "lab_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      unipathway_lab_run_invitations: {
        Row: {
          class_run_id: string
          created_at: string
          invited_by: string
          status: string
          student_id: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          class_run_id: string
          created_at?: string
          invited_by: string
          status?: string
          student_id: string
          tenant_id: string
        }
        Update: {
          class_run_id?: string
          created_at?: string
          invited_by?: string
          status?: string
          student_id?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "unipathway_lab_run_invitations_class_run_id_fkey"
            columns: ["class_run_id"]
            isOneToOne: false
            referencedRelation: "lab_class_runs"
            referencedColumns: ["id"]
          },
        ]
      }
      unipathway_lab_support_requests: {
        Row: {
          answered_at: string | null
          assigned_lecturer_id: string | null
          id: string
          launch_request_id: string
          message: string
          requested_at: string
          response: string | null
          status: string
          student_id: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          answered_at?: string | null
          assigned_lecturer_id?: string | null
          id?: string
          launch_request_id: string
          message: string
          requested_at?: string
          response?: string | null
          status?: string
          student_id: string
          tenant_id: string
        }
        Update: {
          answered_at?: string | null
          assigned_lecturer_id?: string | null
          id?: string
          launch_request_id?: string
          message?: string
          requested_at?: string
          response?: string | null
          status?: string
          student_id?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "unipathway_lab_support_requests_launch_request_id_fkey"
            columns: ["launch_request_id"]
            isOneToOne: false
            referencedRelation: "unipathway_lab_launch_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      unipathway_lab_task_notes: {
        Row: {
          id: string
          notes: string
          reviewer_feedback: string | null
          reviewer_id: string | null
          status: string
          student_id: string
          submitted_at: string | null
          task_id: string
          template_id: string
          tenant_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          notes?: string
          reviewer_feedback?: string | null
          reviewer_id?: string | null
          status?: string
          student_id: string
          submitted_at?: string | null
          task_id: string
          template_id: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          id?: string
          notes?: string
          reviewer_feedback?: string | null
          reviewer_id?: string | null
          status?: string
          student_id?: string
          submitted_at?: string | null
          task_id?: string
          template_id?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "unipathway_lab_task_notes_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "lab_tasks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "unipathway_lab_task_notes_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "lab_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      unipathway_learning_attempts: {
        Row: {
          feedback: string | null
          help_requested: boolean
          id: string
          outcome: string | null
          response: string
          reviewed_at: string | null
          reviewed_by: string | null
          submitted_at: string
          task_id: string
        }
        ComputedFields: never
        Insert: {
          feedback?: string | null
          help_requested?: boolean
          id: string
          outcome?: string | null
          response: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          submitted_at?: string
          task_id: string
        }
        Update: {
          feedback?: string | null
          help_requested?: boolean
          id?: string
          outcome?: string | null
          response?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          submitted_at?: string
          task_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "unipathway_learning_attempts_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "unipathway_learning_tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      unipathway_learning_plans: {
        Row: {
          created_at: string
          created_by: string
          goal: string
          id: string
          module_id: string
          student_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          goal: string
          id?: string
          module_id: string
          student_id: string
        }
        Update: {
          created_at?: string
          created_by?: string
          goal?: string
          id?: string
          module_id?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "unipathway_learning_plans_module_id_fkey"
            columns: ["module_id"]
            isOneToOne: false
            referencedRelation: "modules"
            referencedColumns: ["id"]
          },
        ]
      }
      unipathway_learning_shares: {
        Row: {
          link_id: string
          plan_id: string
        }
        ComputedFields: never
        Insert: {
          link_id: string
          plan_id: string
        }
        Update: {
          link_id?: string
          plan_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "unipathway_learning_shares_link_id_fkey"
            columns: ["link_id"]
            isOneToOne: false
            referencedRelation: "parent_student_links"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "unipathway_learning_shares_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "unipathway_learning_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      unipathway_learning_tasks: {
        Row: {
          baseline: string
          created_at: string
          created_by: string
          diagnostic_evidence: string
          id: string
          instruction: string
          plan_id: string
          position: number
          skill: string
        }
        ComputedFields: never
        Insert: {
          baseline: string
          created_at?: string
          created_by: string
          diagnostic_evidence: string
          id: string
          instruction: string
          plan_id: string
          position: number
          skill: string
        }
        Update: {
          baseline?: string
          created_at?: string
          created_by?: string
          diagnostic_evidence?: string
          id?: string
          instruction?: string
          plan_id?: string
          position?: number
          skill?: string
        }
        Relationships: [
          {
            foreignKeyName: "unipathway_learning_tasks_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "unipathway_learning_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      unipathway_lesson_progress: {
        Row: {
          completed: boolean
          lesson_id: string
          position_seconds: number
          revision: number
          student_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          completed?: boolean
          lesson_id: string
          position_seconds?: number
          revision: number
          student_id?: string
          updated_at?: string
        }
        Update: {
          completed?: boolean
          lesson_id?: string
          position_seconds?: number
          revision?: number
          student_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "unipathway_lesson_progress_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "unipathway_lessons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "unipathway_lesson_progress_lesson_id_revision_fkey"
            columns: ["lesson_id", "revision"]
            isOneToOne: false
            referencedRelation: "unipathway_lesson_revisions"
            referencedColumns: ["lesson_id", "revision"]
          },
        ]
      }
      unipathway_lesson_revisions: {
        Row: {
          changed_by: string | null
          created_at: string
          lesson_id: string
          module_id: string
          revision: number
          snapshot: NonNullable<Json>
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          changed_by?: string | null
          created_at?: string
          lesson_id: string
          module_id: string
          revision: number
          snapshot: NonNullable<Json>
          tenant_id: string
        }
        Update: {
          changed_by?: string | null
          created_at?: string
          lesson_id?: string
          module_id?: string
          revision?: number
          snapshot?: NonNullable<Json>
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "unipathway_lesson_revisions_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "unipathway_lessons"
            referencedColumns: ["id"]
          },
        ]
      }
      unipathway_lessons: {
        Row: {
          body: string
          id: string
          module_id: string
          position: number
          resource_url: string | null
          revision: number
          status: string
          tenant_id: string
          title: string
          transcript: string
          updated_at: string
          video_url: string | null
        }
        ComputedFields: never
        Insert: {
          body?: string
          id?: string
          module_id: string
          position?: number
          resource_url?: string | null
          revision?: number
          status?: string
          tenant_id: string
          title: string
          transcript?: string
          updated_at?: string
          video_url?: string | null
        }
        Update: {
          body?: string
          id?: string
          module_id?: string
          position?: number
          resource_url?: string | null
          revision?: number
          status?: string
          tenant_id?: string
          title?: string
          transcript?: string
          updated_at?: string
          video_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "unipathway_lessons_module_id_fkey"
            columns: ["module_id"]
            isOneToOne: false
            referencedRelation: "modules"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "unipathway_lessons_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "unipathway_lessons_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      unipathway_material_rights: {
        Row: {
          created_at: string
          created_by: string
          distribution_scope: string
          evidence_reference: string
          expires_at: string | null
          id: string
          material_id: string
          module_id: string
          review_status: string
          reviewed_at: string | null
          reviewed_by: string | null
          rights_basis: string
          rights_holder: string
          specification_id: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          distribution_scope?: string
          evidence_reference: string
          expires_at?: string | null
          id?: string
          material_id: string
          module_id: string
          review_status?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          rights_basis: string
          rights_holder: string
          specification_id: string
          tenant_id: string
        }
        Update: {
          created_at?: string
          created_by?: string
          distribution_scope?: string
          evidence_reference?: string
          expires_at?: string | null
          id?: string
          material_id?: string
          module_id?: string
          review_status?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          rights_basis?: string
          rights_holder?: string
          specification_id?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "unipathway_material_rights_material_id_fkey"
            columns: ["material_id"]
            isOneToOne: false
            referencedRelation: "unipathway_module_materials"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "unipathway_material_rights_module_id_fkey"
            columns: ["module_id"]
            isOneToOne: false
            referencedRelation: "modules"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "unipathway_material_rights_specification_id_fkey"
            columns: ["specification_id"]
            isOneToOne: false
            referencedRelation: "unipathway_course_specifications"
            referencedColumns: ["id"]
          },
        ]
      }
      unipathway_microsoft_jobs: {
        Row: {
          attempts: number
          created_at: string
          error_code: string | null
          id: string
          lease_token: string | null
          lease_until: string | null
          requested_by: string
          role_type: string
          status: string
          tenant_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          created_at?: string
          error_code?: string | null
          id?: string
          lease_token?: string | null
          lease_until?: string | null
          requested_by: string
          role_type: string
          status?: string
          tenant_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          attempts?: number
          created_at?: string
          error_code?: string | null
          id?: string
          lease_token?: string | null
          lease_until?: string | null
          requested_by?: string
          role_type?: string
          status?: string
          tenant_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      unipathway_mock_exam_events: {
        Row: {
          approved_by: string | null
          created_at: string
          created_by: string
          duration_minutes: number | null
          exam_component: string | null
          id: string
          paper_reference: string | null
          published_at: string | null
          registration_url: string | null
          starts_at: string | null
          status: string
          syllabus_id: string
          tenant_id: string
          title: string
          total_marks: number | null
        }
        ComputedFields: never
        Insert: {
          approved_by?: string | null
          created_at?: string
          created_by: string
          duration_minutes?: number | null
          exam_component?: string | null
          id?: string
          paper_reference?: string | null
          published_at?: string | null
          registration_url?: string | null
          starts_at?: string | null
          status?: string
          syllabus_id: string
          tenant_id: string
          title: string
          total_marks?: number | null
        }
        Update: {
          approved_by?: string | null
          created_at?: string
          created_by?: string
          duration_minutes?: number | null
          exam_component?: string | null
          id?: string
          paper_reference?: string | null
          published_at?: string | null
          registration_url?: string | null
          starts_at?: string | null
          status?: string
          syllabus_id?: string
          tenant_id?: string
          title?: string
          total_marks?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "unipathway_mock_exam_events_syllabus_id_fkey"
            columns: ["syllabus_id"]
            isOneToOne: false
            referencedRelation: "unipathway_exam_syllabuses"
            referencedColumns: ["id"]
          },
        ]
      }
      unipathway_module_materials: {
        Row: {
          available_at: string | null
          class_session_id: string | null
          created_at: string
          created_by: string
          id: string
          kind: string
          module_id: string
          object_path: string
          publication_status: string
          tenant_id: string
          title: string
        }
        ComputedFields: never
        Insert: {
          available_at?: string | null
          class_session_id?: string | null
          created_at?: string
          created_by: string
          id?: string
          kind: string
          module_id: string
          object_path: string
          publication_status?: string
          tenant_id: string
          title: string
        }
        Update: {
          available_at?: string | null
          class_session_id?: string | null
          created_at?: string
          created_by?: string
          id?: string
          kind?: string
          module_id?: string
          object_path?: string
          publication_status?: string
          tenant_id?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "unipathway_module_materials_class_session_id_fkey"
            columns: ["class_session_id"]
            isOneToOne: false
            referencedRelation: "live_class_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "unipathway_module_materials_module_id_fkey"
            columns: ["module_id"]
            isOneToOne: false
            referencedRelation: "modules"
            referencedColumns: ["id"]
          },
        ]
      }
      unipathway_native_devices: {
        Row: {
          expires_at: string
          id: string
          platform: string
          tenant_id: string
          token: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          expires_at?: string
          id: string
          platform: string
          tenant_id: string
          token: string
          updated_at?: string
          user_id: string
        }
        Update: {
          expires_at?: string
          id?: string
          platform?: string
          tenant_id?: string
          token?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "unipathway_native_devices_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "unipathway_native_devices_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "unipathway_native_devices_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      unipathway_onboarding_drafts: {
        Row: {
          documents: NonNullable<Json>
          form_data: NonNullable<Json>
          id: string
          revision: number
          step: number
          tenant_id: string | null
          updated_at: string
          updated_by: string
        }
        ComputedFields: never
        Insert: {
          documents?: NonNullable<Json>
          form_data?: NonNullable<Json>
          id: string
          revision?: number
          step?: number
          tenant_id?: string | null
          updated_at?: string
          updated_by: string
        }
        Update: {
          documents?: NonNullable<Json>
          form_data?: NonNullable<Json>
          id?: string
          revision?: number
          step?: number
          tenant_id?: string | null
          updated_at?: string
          updated_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "unipathway_onboarding_drafts_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "unipathway_onboarding_drafts_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "unipathway_onboarding_drafts_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      unipathway_payment_attempts: {
        Row: {
          amount_minor: number
          close_evidence: string | null
          created_at: string
          currency: string
          id: string
          invoice_id: string
          mode: string
          payment_id: string | null
          provider: string
          provider_expires_at: string | null
          provider_reference: string | null
          settlement_reference: string | null
          status: string
          student_id: string
          tenant_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount_minor: number
          close_evidence?: string | null
          created_at?: string
          currency?: string
          id?: string
          invoice_id: string
          mode: string
          payment_id?: string | null
          provider: string
          provider_expires_at?: string | null
          provider_reference?: string | null
          settlement_reference?: string | null
          status?: string
          student_id: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          amount_minor?: number
          close_evidence?: string | null
          created_at?: string
          currency?: string
          id?: string
          invoice_id?: string
          mode?: string
          payment_id?: string | null
          provider?: string
          provider_expires_at?: string | null
          provider_reference?: string | null
          settlement_reference?: string | null
          status?: string
          student_id?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "unipathway_payment_attempts_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "unipathway_payment_attempts_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: false
            referencedRelation: "payments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "unipathway_payment_attempts_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "unipathway_payment_attempts_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      unipathway_placement_actions: {
        Row: {
          action: string
          actor_id: string
          created_at: string
          id: string
          payload: NonNullable<Json>
          placement_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id: string
          created_at?: string
          id: string
          payload: NonNullable<Json>
          placement_id: string
        }
        Update: {
          action?: string
          actor_id?: string
          created_at?: string
          id?: string
          payload?: NonNullable<Json>
          placement_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "unipathway_placement_actions_placement_id_fkey"
            columns: ["placement_id"]
            isOneToOne: false
            referencedRelation: "unipathway_placements"
            referencedColumns: ["id"]
          },
        ]
      }
      unipathway_placement_logs: {
        Row: {
          created_at: string
          id: string
          minutes: number
          notes: string
          placement_id: string
          review_reason: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          submitted_by: string
          worked_on: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id: string
          minutes: number
          notes: string
          placement_id: string
          review_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          submitted_by: string
          worked_on: string
        }
        Update: {
          created_at?: string
          id?: string
          minutes?: number
          notes?: string
          placement_id?: string
          review_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          submitted_by?: string
          worked_on?: string
        }
        Relationships: [
          {
            foreignKeyName: "unipathway_placement_logs_placement_id_fkey"
            columns: ["placement_id"]
            isOneToOne: false
            referencedRelation: "unipathway_placements"
            referencedColumns: ["id"]
          },
        ]
      }
      unipathway_placements: {
        Row: {
          created_at: string
          created_by: string
          employer_name: string
          ends_on: string
          id: string
          learning_goals: string
          organisation_id: string
          programme_id: string
          programme_title: string
          required: boolean
          required_minutes: number
          starts_on: string
          status: string
          student_id: string
          student_name: string
          supervisor_id: string
          supervisor_name: string
          tenant_id: string
          title: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          employer_name: string
          ends_on: string
          id: string
          learning_goals: string
          organisation_id: string
          programme_id: string
          programme_title: string
          required: boolean
          required_minutes: number
          starts_on: string
          status?: string
          student_id: string
          student_name: string
          supervisor_id: string
          supervisor_name: string
          tenant_id: string
          title: string
        }
        Update: {
          created_at?: string
          created_by?: string
          employer_name?: string
          ends_on?: string
          id?: string
          learning_goals?: string
          organisation_id?: string
          programme_id?: string
          programme_title?: string
          required?: boolean
          required_minutes?: number
          starts_on?: string
          status?: string
          student_id?: string
          student_name?: string
          supervisor_id?: string
          supervisor_name?: string
          tenant_id?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "unipathway_placements_organisation_id_fkey"
            columns: ["organisation_id"]
            isOneToOne: false
            referencedRelation: "unipathway_employer_organisations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "unipathway_placements_programme_id_fkey"
            columns: ["programme_id"]
            isOneToOne: false
            referencedRelation: "programmes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "unipathway_placements_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "unipathway_placements_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      unipathway_public_course_offers: {
        Row: {
          availability: string
          course_key: string
          entry_requirements: string
          fees: string
          intake_date: string
          published: boolean
          revision: number
          valid_until: string
          verified_at: string
        }
        ComputedFields: never
        Insert: {
          availability: string
          course_key: string
          entry_requirements: string
          fees: string
          intake_date: string
          published?: boolean
          revision?: number
          valid_until: string
          verified_at?: string
        }
        Update: {
          availability?: string
          course_key?: string
          entry_requirements?: string
          fees?: string
          intake_date?: string
          published?: boolean
          revision?: number
          valid_until?: string
          verified_at?: string
        }
        Relationships: []
      }
      unipathway_recording_jobs: {
        Row: {
          attempts: number
          error_code: string | null
          finished_at: string | null
          lease_id: string | null
          lease_until: string | null
          requested_at: string
          requested_by: string | null
          result_count: number
          session_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          error_code?: string | null
          finished_at?: string | null
          lease_id?: string | null
          lease_until?: string | null
          requested_at?: string
          requested_by?: string | null
          result_count?: number
          session_id: string
          status?: string
        }
        Update: {
          attempts?: number
          error_code?: string | null
          finished_at?: string | null
          lease_id?: string | null
          lease_until?: string | null
          requested_at?: string
          requested_by?: string | null
          result_count?: number
          session_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "unipathway_recording_jobs_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: true
            referencedRelation: "live_class_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      unipathway_recording_reviews: {
        Row: {
          artifact_id: string
          id: string
          new_status: string
          previous_status: string
          reviewed_at: string
          reviewer_id: string
          session_id: string
        }
        ComputedFields: never
        Insert: {
          artifact_id: string
          id?: string
          new_status: string
          previous_status: string
          reviewed_at?: string
          reviewer_id: string
          session_id: string
        }
        Update: {
          artifact_id?: string
          id?: string
          new_status?: string
          previous_status?: string
          reviewed_at?: string
          reviewer_id?: string
          session_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "unipathway_recording_reviews_artifact_id_fkey"
            columns: ["artifact_id"]
            isOneToOne: false
            referencedRelation: "live_class_artifacts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "unipathway_recording_reviews_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "live_class_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      unipathway_schedule_changes: {
        Row: {
          action: string
          changed_by: string
          created_at: string
          current: NonNullable<Json>
          id: string
          module_id: string
          previous: Json | null
          reason: string
          schedule_id: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          changed_by: string
          created_at?: string
          current: NonNullable<Json>
          id?: string
          module_id: string
          previous?: Json | null
          reason: string
          schedule_id: string
          tenant_id: string
        }
        Update: {
          action?: string
          changed_by?: string
          created_at?: string
          current?: NonNullable<Json>
          id?: string
          module_id?: string
          previous?: Json | null
          reason?: string
          schedule_id?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "unipathway_schedule_changes_schedule_id_fkey"
            columns: ["schedule_id"]
            isOneToOne: false
            referencedRelation: "scheduled_lectures"
            referencedColumns: ["id"]
          },
        ]
      }
      unipathway_staff_access_profiles: {
        Row: {
          changed_by: string
          overrides: NonNullable<Json>
          revision: number
          staff_role: Database["public"]["Enums"]["app_role"]
          tenant_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          changed_by: string
          overrides?: NonNullable<Json>
          revision?: number
          staff_role: Database["public"]["Enums"]["app_role"]
          tenant_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          changed_by?: string
          overrides?: NonNullable<Json>
          revision?: number
          staff_role?: Database["public"]["Enums"]["app_role"]
          tenant_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "unipathway_staff_access_profiles_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "unipathway_staff_access_profiles_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      unipathway_staff_invitations: {
        Row: {
          assigned_user_id: string | null
          created_at: string
          email: string
          email_sent: boolean
          expires_at: string
          full_name: string
          id: string
          prepared_by: string
          requested_overrides: NonNullable<Json>
          role: Database["public"]["Enums"]["app_role"]
          status: string
          tenant_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assigned_user_id?: string | null
          created_at?: string
          email: string
          email_sent?: boolean
          expires_at?: string
          full_name: string
          id?: string
          prepared_by: string
          requested_overrides?: NonNullable<Json>
          role: Database["public"]["Enums"]["app_role"]
          status?: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          assigned_user_id?: string | null
          created_at?: string
          email?: string
          email_sent?: boolean
          expires_at?: string
          full_name?: string
          id?: string
          prepared_by?: string
          requested_overrides?: NonNullable<Json>
          role?: Database["public"]["Enums"]["app_role"]
          status?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "unipathway_staff_invitations_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "unipathway_staff_invitations_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      unipathway_staff_tasks: {
        Row: {
          assigned_to: string
          created_at: string
          created_by: string
          detail: string
          due_on: string
          id: string
          outcome: string
          priority: string
          status: string
          tenant_id: string
          title: string
          updated_at: string
          version: number
        }
        ComputedFields: never
        Insert: {
          assigned_to: string
          created_at?: string
          created_by?: string
          detail?: string
          due_on: string
          id?: string
          outcome?: string
          priority?: string
          status?: string
          tenant_id: string
          title: string
          updated_at?: string
          version?: number
        }
        Update: {
          assigned_to?: string
          created_at?: string
          created_by?: string
          detail?: string
          due_on?: string
          id?: string
          outcome?: string
          priority?: string
          status?: string
          tenant_id?: string
          title?: string
          updated_at?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "unipathway_staff_tasks_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "unipathway_staff_tasks_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      unipathway_stripe_receipts: {
        Row: {
          amount_minor: number
          currency: string
          event_id: string
          intent_id: string
          invoice_id: string
          live: boolean
          payment_id: string
          recorded_at: string
          student_id: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          amount_minor: number
          currency: string
          event_id: string
          intent_id: string
          invoice_id: string
          live: boolean
          payment_id: string
          recorded_at?: string
          student_id: string
          tenant_id: string
        }
        Update: {
          amount_minor?: number
          currency?: string
          event_id?: string
          intent_id?: string
          invoice_id?: string
          live?: boolean
          payment_id?: string
          recorded_at?: string
          student_id?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "unipathway_stripe_receipts_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "unipathway_stripe_receipts_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: false
            referencedRelation: "payments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "unipathway_stripe_receipts_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "unipathway_stripe_receipts_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      unipathway_student_application_plans: {
        Row: {
          category: string
          completed: boolean
          created_at: string
          id: string
          owner_id: string
          planning_date: string
          tenant_id: string
          title: string
        }
        ComputedFields: never
        Insert: {
          category: string
          completed?: boolean
          created_at?: string
          id?: string
          owner_id?: string
          planning_date: string
          tenant_id: string
          title: string
        }
        Update: {
          category?: string
          completed?: boolean
          created_at?: string
          id?: string
          owner_id?: string
          planning_date?: string
          tenant_id?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "unipathway_student_application_plans_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "unipathway_student_application_plans_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      unipathway_student_lab_entitlements: {
        Row: {
          issued_at: string
          issued_by: string
          module_id: string
          revoked_at: string | null
          student_id: string
          tenant_id: string
          valid_until: string
        }
        ComputedFields: never
        Insert: {
          issued_at?: string
          issued_by: string
          module_id: string
          revoked_at?: string | null
          student_id: string
          tenant_id: string
          valid_until: string
        }
        Update: {
          issued_at?: string
          issued_by?: string
          module_id?: string
          revoked_at?: string | null
          student_id?: string
          tenant_id?: string
          valid_until?: string
        }
        Relationships: [
          {
            foreignKeyName: "unipathway_student_lab_entitlements_module_id_fkey"
            columns: ["module_id"]
            isOneToOne: false
            referencedRelation: "modules"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "unipathway_student_lab_entitlements_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "unipathway_student_lab_entitlements_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      unipathway_syllabus_objectives: {
        Row: {
          display_order: number
          exam_component: string | null
          id: string
          learning_evidence: string | null
          objective_code: string
          objective_text: string
          requires_supervised_practical: boolean
          syllabus_id: string
          tenant_id: string
          topic: string
        }
        ComputedFields: never
        Insert: {
          display_order: number
          exam_component?: string | null
          id?: string
          learning_evidence?: string | null
          objective_code: string
          objective_text: string
          requires_supervised_practical?: boolean
          syllabus_id: string
          tenant_id: string
          topic: string
        }
        Update: {
          display_order?: number
          exam_component?: string | null
          id?: string
          learning_evidence?: string | null
          objective_code?: string
          objective_text?: string
          requires_supervised_practical?: boolean
          syllabus_id?: string
          tenant_id?: string
          topic?: string
        }
        Relationships: [
          {
            foreignKeyName: "unipathway_syllabus_objectives_syllabus_id_fkey"
            columns: ["syllabus_id"]
            isOneToOne: false
            referencedRelation: "unipathway_exam_syllabuses"
            referencedColumns: ["id"]
          },
        ]
      }
      unipathway_task_history: {
        Row: {
          changed_by: string
          created_at: string
          id: string
          snapshot: NonNullable<Json>
          task_id: string
          version: number
        }
        ComputedFields: never
        Insert: {
          changed_by: string
          created_at?: string
          id?: string
          snapshot: NonNullable<Json>
          task_id: string
          version: number
        }
        Update: {
          changed_by?: string
          created_at?: string
          id?: string
          snapshot?: NonNullable<Json>
          task_id?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "unipathway_task_history_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "unipathway_staff_tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      unipathway_teams_teaching_plans: {
        Row: {
          duration_minutes: number
          groups: NonNullable<Json>
          instructions: string
          revision: number
          session_id: string
          updated_at: string
          updated_by: string
        }
        ComputedFields: never
        Insert: {
          duration_minutes?: number
          groups?: NonNullable<Json>
          instructions?: string
          revision?: number
          session_id: string
          updated_at?: string
          updated_by: string
        }
        Update: {
          duration_minutes?: number
          groups?: NonNullable<Json>
          instructions?: string
          revision?: number
          session_id?: string
          updated_at?: string
          updated_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "unipathway_teams_teaching_plans_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: true
            referencedRelation: "live_class_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      unipathway_tuition_report_shares: {
        Row: {
          link_id: string
          plan_id: string
        }
        ComputedFields: never
        Insert: {
          link_id: string
          plan_id: string
        }
        Update: {
          link_id?: string
          plan_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "unipathway_tuition_report_shares_plan_id_link_id_fkey"
            columns: ["plan_id", "link_id"]
            isOneToOne: true
            referencedRelation: "unipathway_learning_shares"
            referencedColumns: ["plan_id", "link_id"]
          },
        ]
      }
      unipathway_tuition_reports: {
        Row: {
          audience: string
          authored_by: string
          concern: string | null
          created_at: string
          focus: string | null
          id: string
          learner_id: string
          module_id: string
          next_action: string | null
          plan_id: string
          strength: string | null
          summary: string
          tenant_id: string
          withdrawn_at: string | null
          withdrawn_by: string | null
        }
        ComputedFields: never
        Insert: {
          audience: string
          authored_by: string
          concern?: string | null
          created_at?: string
          focus?: string | null
          id: string
          learner_id: string
          module_id: string
          next_action?: string | null
          plan_id: string
          strength?: string | null
          summary: string
          tenant_id: string
          withdrawn_at?: string | null
          withdrawn_by?: string | null
        }
        Update: {
          audience?: string
          authored_by?: string
          concern?: string | null
          created_at?: string
          focus?: string | null
          id?: string
          learner_id?: string
          module_id?: string
          next_action?: string | null
          plan_id?: string
          strength?: string | null
          summary?: string
          tenant_id?: string
          withdrawn_at?: string | null
          withdrawn_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "unipathway_tuition_reports_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "unipathway_learning_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      unipathway_welfare_case_events: {
        Row: {
          created_at: string
          from_status: string
          id: string
          internal_note: string
          request_id: string
          reviewer_id: string
          tenant_id: string
          to_status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          from_status: string
          id?: string
          internal_note: string
          request_id: string
          reviewer_id: string
          tenant_id: string
          to_status: string
        }
        Update: {
          created_at?: string
          from_status?: string
          id?: string
          internal_note?: string
          request_id?: string
          reviewer_id?: string
          tenant_id?: string
          to_status?: string
        }
        Relationships: [
          {
            foreignKeyName: "unipathway_welfare_case_events_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "unipathway_welfare_requests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "unipathway_welfare_case_events_reviewer_id_fkey"
            columns: ["reviewer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "unipathway_welfare_case_events_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "unipathway_welfare_case_events_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      unipathway_welfare_replies: {
        Row: {
          created_at: string
          id: string
          message: string
          request_id: string
          request_nonce: string
          tenant_id: string
          welfare_user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          message: string
          request_id: string
          request_nonce: string
          tenant_id: string
          welfare_user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          message?: string
          request_id?: string
          request_nonce?: string
          tenant_id?: string
          welfare_user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "unipathway_welfare_replies_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "unipathway_welfare_requests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "unipathway_welfare_replies_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "unipathway_welfare_replies_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "unipathway_welfare_replies_welfare_user_id_fkey"
            columns: ["welfare_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      unipathway_welfare_requests: {
        Row: {
          anonymous: boolean
          category: string
          created_at: string
          id: string
          message: string
          reviewed_by: string | null
          revision: number
          status: string
          student_id: string | null
          tenant_id: string
          updated_at: string
          urgency: string
        }
        ComputedFields: never
        Insert: {
          anonymous: boolean
          category: string
          created_at?: string
          id?: string
          message: string
          reviewed_by?: string | null
          revision?: number
          status?: string
          student_id?: string | null
          tenant_id: string
          updated_at?: string
          urgency: string
        }
        Update: {
          anonymous?: boolean
          category?: string
          created_at?: string
          id?: string
          message?: string
          reviewed_by?: string | null
          revision?: number
          status?: string
          student_id?: string | null
          tenant_id?: string
          updated_at?: string
          urgency?: string
        }
        Relationships: [
          {
            foreignKeyName: "unipathway_welfare_requests_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "unipathway_welfare_requests_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "unipathway_welfare_requests_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "unipathway_welfare_requests_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      university_commission_claim_events: {
        Row: {
          actor_id: string | null
          claim_id: string
          from_status: string | null
          id: string
          occurred_at: string
          tenant_id: string
          to_status: string
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          claim_id: string
          from_status?: string | null
          id?: string
          occurred_at?: string
          tenant_id: string
          to_status: string
        }
        Update: {
          actor_id?: string | null
          claim_id?: string
          from_status?: string | null
          id?: string
          occurred_at?: string
          tenant_id?: string
          to_status?: string
        }
        Relationships: [
          {
            foreignKeyName: "university_commission_claim_events_claim_id_fkey"
            columns: ["claim_id"]
            isOneToOne: false
            referencedRelation: "university_commission_claims"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "university_commission_claim_events_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "university_commission_claim_events_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      university_commission_claims: {
        Row: {
          agreement_id: string
          commission_currency: string
          commission_due: number
          created_at: string
          created_by: string
          enrolment_confirmed_on: string
          id: string
          invoice_reference: string | null
          invoiced_at: string | null
          receipt_reference: string | null
          received_amount: number
          received_on: string | null
          referral_id: string
          reversal_reference: string | null
          reviewed_by: string | null
          status: string
          tenant_id: string
          tuition_amount: number | null
          university_enrolment_evidence: string | null
          updated_at: string
          verified_at: string | null
        }
        ComputedFields: never
        Insert: {
          agreement_id: string
          commission_currency: string
          commission_due: number
          created_at?: string
          created_by: string
          enrolment_confirmed_on: string
          id?: string
          invoice_reference?: string | null
          invoiced_at?: string | null
          receipt_reference?: string | null
          received_amount?: number
          received_on?: string | null
          referral_id: string
          reversal_reference?: string | null
          reviewed_by?: string | null
          status?: string
          tenant_id: string
          tuition_amount?: number | null
          university_enrolment_evidence?: string | null
          updated_at?: string
          verified_at?: string | null
        }
        Update: {
          agreement_id?: string
          commission_currency?: string
          commission_due?: number
          created_at?: string
          created_by?: string
          enrolment_confirmed_on?: string
          id?: string
          invoice_reference?: string | null
          invoiced_at?: string | null
          receipt_reference?: string | null
          received_amount?: number
          received_on?: string | null
          referral_id?: string
          reversal_reference?: string | null
          reviewed_by?: string | null
          status?: string
          tenant_id?: string
          tuition_amount?: number | null
          university_enrolment_evidence?: string | null
          updated_at?: string
          verified_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "university_commission_claims_agreement_id_fkey"
            columns: ["agreement_id"]
            isOneToOne: false
            referencedRelation: "international_partner_agreements"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "university_commission_claims_referral_id_fkey"
            columns: ["referral_id"]
            isOneToOne: false
            referencedRelation: "international_partner_referrals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "university_commission_claims_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "university_commission_claims_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      user_presence: {
        Row: {
          last_seen: string
          status: string
          typing_in: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          last_seen?: string
          status?: string
          typing_in?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          last_seen?: string
          status?: string
          typing_in?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          tenant_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          tenant_id?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          tenant_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_roles_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_roles_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      partner_universities_public: {
        Row: {
          country: string | null
          fee: string | null
          flag: string | null
          id: string | null
          ielts: string | null
          intake: string | null
          name: string | null
          programme: string | null
          status: string | null
          url: string | null
        }
        ComputedFields: never
        Insert: {
          country?: string | null
          fee?: string | null
          flag?: string | null
          id?: string | null
          ielts?: string | null
          intake?: string | null
          name?: string | null
          programme?: string | null
          status?: string | null
          url?: string | null
        }
        Update: {
          country?: string | null
          fee?: string | null
          flag?: string | null
          id?: string | null
          ielts?: string | null
          intake?: string | null
          name?: string | null
          programme?: string | null
          status?: string | null
          url?: string | null
        }
        Relationships: []
      }
      quiz_questions_safe: {
        Row: {
          created_at: string | null
          id: string | null
          options: Json | null
          points: number | null
          question_text: string | null
          question_type: Database["public"]["Enums"]["question_type"] | null
          quiz_id: string | null
          sort_order: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "quiz_questions_quiz_id_fkey"
            columns: ["quiz_id"]
            isOneToOne: false
            referencedRelation: "quizzes"
            referencedColumns: ["id"]
          },
        ]
      }
      quiz_questions_student: {
        Row: {
          created_at: string | null
          id: string | null
          options: Json | null
          points: number | null
          question_text: string | null
          question_type: Database["public"]["Enums"]["question_type"] | null
          quiz_id: string | null
          sort_order: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "quiz_questions_quiz_id_fkey"
            columns: ["quiz_id"]
            isOneToOne: false
            referencedRelation: "quizzes"
            referencedColumns: ["id"]
          },
        ]
      }
      tenants_public: {
        Row: {
          accent_color: string | null
          brand_name: string | null
          id: string | null
          logo_url: string | null
          name: string | null
          primary_color: string | null
          slug: string | null
          status: Database["public"]["Enums"]["tenant_status"] | null
        }
        ComputedFields: never
        Insert: {
          accent_color?: string | null
          brand_name?: string | null
          id?: string | null
          logo_url?: string | null
          name?: string | null
          primary_color?: string | null
          slug?: string | null
          status?: Database["public"]["Enums"]["tenant_status"] | null
        }
        Update: {
          accent_color?: string | null
          brand_name?: string | null
          id?: string | null
          logo_url?: string | null
          name?: string | null
          primary_color?: string | null
          slug?: string | null
          status?: Database["public"]["Enums"]["tenant_status"] | null
        }
        Relationships: []
      }
      transport_vehicles_student: {
        Row: {
          capacity: number | null
          created_at: string | null
          id: string | null
          status: string | null
          tenant_id: string | null
          vehicle_number: string | null
          vehicle_type: string | null
        }
        ComputedFields: never
        Insert: {
          capacity?: number | null
          created_at?: string | null
          id?: string | null
          status?: string | null
          tenant_id?: string | null
          vehicle_number?: string | null
          vehicle_type?: string | null
        }
        Update: {
          capacity?: number | null
          created_at?: string | null
          id?: string | null
          status?: string | null
          tenant_id?: string | null
          vehicle_number?: string | null
          vehicle_type?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "transport_vehicles_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transport_vehicles_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
      unipathway_account_invitations: {
        Row: {
          completed_at: string | null
          created_at: string | null
          email: string | null
          email_sent: boolean | null
          full_name: string | null
          id: string | null
          role: Database["public"]["Enums"]["app_role"] | null
          status: string | null
          tenant_id: string | null
        }
        ComputedFields: never
        Insert: {
          completed_at?: never
          created_at?: string | null
          email?: string | null
          email_sent?: boolean | null
          full_name?: string | null
          id?: string | null
          role?: Database["public"]["Enums"]["app_role"] | null
          status?: string | null
          tenant_id?: string | null
        }
        Update: {
          completed_at?: never
          created_at?: string | null
          email?: string | null
          email_sent?: boolean | null
          full_name?: string | null
          id?: string | null
          role?: Database["public"]["Enums"]["app_role"] | null
          status?: string | null
          tenant_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "unipathway_staff_invitations_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "unipathway_staff_invitations_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants_public"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      accrue_centre_fee_commission: {
        Args: { _event_id: string }
        Returns: number
      }
      act_uni_community_space: {
        Args: {
          body: string
          m: string
          op: string
          r: string
          request_id: string
          t: string
          target: string
          title: string
        }
        Returns: Json
      }
      activate_international_service_from_lead: {
        Args: { p_billing_mode?: string; p_enquiry: string; p_student: string }
        Returns: string
      }
      add_unipathway_learning_task: {
        Args: {
          p_baseline: string
          p_diagnostic: string
          p_id: string
          p_instruction: string
          p_plan: string
          p_skill: string
        }
        Returns: string
      }
      add_unipathway_tuition_report: {
        Args: {
          p_audience: string
          p_concern: string
          p_focus: string
          p_id: string
          p_next_action: string
          p_plan: string
          p_strength: string
          p_summary: string
        }
        Returns: string
      }
      admissions_email_status: {
        Args: { p_centre: string; p_offset?: number; p_pending?: boolean }
        Returns: {
          family_accepted: boolean
          received: string
          reference: string
          staff_accepted: boolean
        }[]
      }
      advance_uni_workforce_project: {
        Args: {
          p_project: string
          p_reference: string
          p_revision: number
          p_stage: string
          p_tenant: string
        }
        Returns: Json
      }
      allocate_unipathway_independent_marker: {
        Args: {
          p_attempt: string
          p_marker: string
          p_quality_reviewer: string
        }
        Returns: undefined
      }
      answer_unipathway_class_question: {
        Args: { p_answer: string; p_publish?: boolean; p_question: string }
        Returns: undefined
      }
      answer_unipathway_lab_support: {
        Args: { p_response: string; p_support: string }
        Returns: undefined
      }
      append_unipathway_whiteboard_operation: {
        Args: { p_board: string; p_operation: Json }
        Returns: {
          created_at: string
          sequence: number
        }[]
      }
      approve_ielts_coach_learner: {
        Args: {
          p_enabled: boolean
          p_revision: number
          p_role: string
          p_student: string
          p_tenant: string
        }
        Returns: Json
      }
      approve_uni_agent_fee_contract: {
        Args: { p_reference: string; p_referral: string; p_tenant: string }
        Returns: string
      }
      approve_uni_agent_subagent: {
        Args: {
          p_child: string
          p_nomination: string
          p_reference: string
          p_tenant: string
        }
        Returns: string
      }
      approve_unipathway_appeal_policy: {
        Args: { p_brief: string; p_days: number; p_policy: string }
        Returns: undefined
      }
      approve_unipathway_teaching_syllabus: {
        Args: { p_syllabus: string }
        Returns: undefined
      }
      approve_unipathway_urgent_class_release: {
        Args: { p_reason: string; p_session: string }
        Returns: Json
      }
      assign_uni_room_host: {
        Args: { p_host: string; p_lesson: string; p_revision: number }
        Returns: number
      }
      assign_unipathway_appeal_reviewer: {
        Args: { p_appeal: string; p_reviewer: string }
        Returns: undefined
      }
      audit_uni_mail_ai: { Args: { p_thread: string }; Returns: undefined }
      authorize_ielts_tutorial_notice: {
        Args: { p_id: string; p_lease: string; p_tenant: string }
        Returns: Json
      }
      auto_schedule_module: {
        Args: {
          _academic_year?: string
          _color?: string
          _lecturer_id: string
          _module_id: string
          _semester?: number
          _tenant_id: string
        }
        Returns: Json
      }
      bind_unipathway_invoice_checkout: {
        Args: {
          p_attempt: string
          p_expires_at: string
          p_mode: string
          p_provider: string
          p_reference: string
        }
        Returns: Json
      }
      campus_camera: {
        Args: {
          p_camera: string
          p_enabled: boolean
          p_guard: boolean
          p_location: string
          p_name: string
          p_reference: string
          p_tenant: string
        }
        Returns: string
      }
      campus_control: {
        Args: {
          p_action: string
          p_camera?: string
          p_email?: string
          p_hours?: number
          p_person?: string
          p_profile?: string
          p_tenant: string
        }
        Returns: Json
      }
      campus_floor: {
        Args: {
          p_action: string
          p_as: string
          p_room?: string
          p_tenant: string
          p_value?: string
        }
        Returns: Json
      }
      campus_guest: { Args: { p_tenant: string }; Returns: Json }
      campus_manage: {
        Args: {
          p_action: string
          p_scope: string
          p_tenant: string
          p_value: string
        }
        Returns: Json
      }
      campus_overview: { Args: { p_tenant: string }; Returns: Json }
      campus_screen: {
        Args: { p_screen: string; p_tenant: string }
        Returns: Json
      }
      campus_view_allowed: {
        Args: {
          p_camera: string
          p_mode: string
          p_role: string
          p_tenant: string
        }
        Returns: boolean
      }
      can_access_ielts_speaking: {
        Args: { p_path: string; p_write?: boolean }
        Returns: boolean
      }
      can_access_my_unipathway_class_resource: {
        Args: { p_session: string; p_tenant: string }
        Returns: boolean
      }
      can_access_partner_file: {
        Args: { p_name: string; p_write?: boolean }
        Returns: boolean
      }
      can_access_uni_lab_run: { Args: { p_run: string }; Returns: boolean }
      can_access_uni_lab_template: {
        Args: { p_template: string }
        Returns: boolean
      }
      can_author_uni_assessment: {
        Args: { p_module: string; p_tenant: string }
        Returns: boolean
      }
      can_create_uni_lab_in_module: {
        Args: { p_module: string; p_tenant: string }
        Returns: boolean
      }
      can_join_unipathway_class: {
        Args: { p_session: string }
        Returns: boolean
      }
      can_manage_education_knowledge: {
        Args: { p_tenant: string }
        Returns: boolean
      }
      can_manage_uni_assessment: { Args: { p_brief: string }; Returns: boolean }
      can_manage_uni_lab_request: {
        Args: { p_request: string }
        Returns: boolean
      }
      can_manage_uni_lab_run: { Args: { p_run: string }; Returns: boolean }
      can_manage_uni_lab_template: {
        Args: { p_template: string }
        Returns: boolean
      }
      can_manage_uni_syllabus: { Args: { p_tenant: string }; Returns: boolean }
      can_manage_unipathway_class: {
        Args: { p_session: string }
        Returns: boolean
      }
      can_manage_unipathway_microsoft: {
        Args: { p_tenant: string }
        Returns: boolean
      }
      can_manage_unipathway_module: {
        Args: { p_module: string }
        Returns: boolean
      }
      can_mark_uni_attempt: { Args: { p_attempt: string }; Returns: boolean }
      can_open_my_unipathway_class_media: {
        Args: { p_path: string }
        Returns: boolean
      }
      can_open_my_unipathway_material: {
        Args: { p_path: string }
        Returns: boolean
      }
      can_quality_uni_attempt: { Args: { p_attempt: string }; Returns: boolean }
      can_read_language_recording: { Args: { _name: string }; Returns: boolean }
      can_read_uni_appeal_attempt: {
        Args: { p_attempt: string }
        Returns: boolean
      }
      can_read_uni_appeal_brief: { Args: { p_brief: string }; Returns: boolean }
      can_read_unipathway_class_media: {
        Args: { p_path: string }
        Returns: boolean
      }
      can_read_unipathway_coursework_file: {
        Args: { p_path: string }
        Returns: boolean
      }
      can_read_unipathway_learning_plan: {
        Args: { p_plan: string }
        Returns: boolean
      }
      can_read_unipathway_learning_task: {
        Args: { p_task: string }
        Returns: boolean
      }
      can_read_unipathway_module_asset: {
        Args: { p_path: string }
        Returns: boolean
      }
      can_review_uni_assessment_brief: {
        Args: { p_brief: string }
        Returns: boolean
      }
      can_review_unipathway_class: {
        Args: { p_session: string }
        Returns: boolean
      }
      can_study_uni_assessment: { Args: { p_brief: string }; Returns: boolean }
      can_upload_unipathway_module_asset: {
        Args: { p_path: string }
        Returns: boolean
      }
      can_view_uni_syllabus: { Args: { p_syllabus: string }; Returns: boolean }
      can_view_unipathway_module: {
        Args: { p_module: string }
        Returns: boolean
      }
      can_write_unipathway_coursework_file: {
        Args: { p_path: string }
        Returns: boolean
      }
      cancel_uni_calendar_class: {
        Args: { p_session: string }
        Returns: undefined
      }
      cancel_uni_mail_draft: { Args: { p_message: string }; Returns: undefined }
      capture_uni_email: { Args: { p_event: Json }; Returns: string }
      change_unipathway_placement: {
        Args: { p_action: string; p_data: Json; p_request: string }
        Returns: string
      }
      check_my_unipathway_tech_lab: {
        Args: { p_module: string }
        Returns: boolean
      }
      claim_factory_events: {
        Args: { p_limit?: number; p_tenant: string }
        Returns: {
          attempts: number
          created_at: string
          entity_type: string | null
          event_type: string
          exported_at: string | null
          factory_run_id: string | null
          id: string
          last_error: string | null
          lease_token: string | null
          lease_until: string | null
          next_attempt_at: string | null
          payload: NonNullable<Json>
          processed_at: string | null
          source_id: string
          source_table: string
          status: string
          student_id: string | null
          tenant_id: string
        }[]
        SetofOptions: {
          from: "*"
          to: "omniqora_event_outbox"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      claim_ielts_tutorial_notice: { Args: { p_tenant: string }; Returns: Json }
      claim_uni_aws_lab_cleanup: {
        Args: {
          p_fleet: string
          p_region: string
          p_stack: string
          p_tenant: string
        }
        Returns: Json
      }
      claim_uni_calendar_job: { Args: { p_tenant: string }; Returns: Json }
      claim_uni_mail_send: {
        Args: { p_provider?: string; p_tenant: string }
        Returns: Json
      }
      claim_uni_teams_attendance: { Args: { p_tenant: string }; Returns: Json }
      claim_unipathway_lab_help: {
        Args: { p_request: string; p_resolved?: boolean }
        Returns: undefined
      }
      claim_unipathway_microsoft_job: {
        Args: { p_tenant: string }
        Returns: Json
      }
      claim_unipathway_recording_job: {
        Args: { p_tenant: string }
        Returns: Json
      }
      classify_ielts_study_lesson: {
        Args: {
          p_enabled: boolean
          p_request: string
          p_revision: number
          p_role: string
          p_session: string
          p_tenant: string
        }
        Returns: Json
      }
      close_unipathway_unpaid_checkout: {
        Args: {
          p_attempt: string
          p_evidence: string
          p_mode: string
          p_provider: string
          p_reference: string
        }
        Returns: Json
      }
      close_unipathway_witnessed_muster: {
        Args: {
          p_authorised: boolean
          p_event: string
          p_note: string
          p_request: string
          p_tenant: string
          p_unresolved: number
        }
        Returns: Json
      }
      complete_unipathway_account_invitation: {
        Args: { p_email_sent: boolean; p_invitation: string; p_user: string }
        Returns: Json
      }
      complete_unipathway_admission: {
        Args: {
          p_application: string
          p_expected_stage: string
          p_note: string
          p_programme: string
          p_student: string
        }
        Returns: string
      }
      configure_uni_mailbox: {
        Args: {
          p_address: string
          p_enabled?: boolean
          p_graph: string
          p_member: string
          p_send?: boolean
        }
        Returns: string
      }
      confirm_unipathway_actual_class_end: {
        Args: { p_evidence: string; p_session: string }
        Returns: Json
      }
      confirm_unipathway_public_message_mail: {
        Args: { p_email_id: string; p_kind: string; p_request: string }
        Returns: boolean
      }
      consume_interactive_lab_ai: {
        Args: { p_daily_limit: number }
        Returns: boolean
      }
      consume_study_tutor_quota: { Args: { p_user: string }; Returns: Json }
      consume_unipathway_enquiry_quota: {
        Args: { p_digest: string; p_limit?: number }
        Returns: boolean
      }
      create_pathway_application: {
        Args: { p_intake?: string; p_route: string; p_student: string }
        Returns: string
      }
      create_uni_workforce_project: {
        Args: { p_payload: Json; p_request: string; p_tenant: string }
        Returns: string
      }
      create_unipathway_centre_from_draft: {
        Args: { p_id: string; p_revision: number }
        Returns: string
      }
      create_unipathway_learning_plan: {
        Args: { p_goal: string; p_module: string; p_student: string }
        Returns: string
      }
      create_unipathway_private_conversation: {
        Args: { p_name: string }
        Returns: string
      }
      current_unipathway_tenant_id: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      decide_unipathway_quality_mark: {
        Args: { p_approve: boolean; p_attempt: string; p_rationale: string }
        Returns: undefined
      }
      delete_user_account: { Args: { _user_id: string }; Returns: undefined }
      discard_unipathway_coursework_file: {
        Args: { p_upload: string }
        Returns: undefined
      }
      ensure_my_account: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      export_user_data: { Args: { _user_id: string }; Returns: Json }
      finalise_unipathway_grade_appeal: {
        Args: { p_accept: boolean; p_appeal: string; p_reasoning: string }
        Returns: undefined
      }
      finish_factory_event: {
        Args: {
          p_error: string
          p_id: string
          p_lease: string
          p_run_id: string
        }
        Returns: boolean
      }
      finish_ielts_coach_request: {
        Args: {
          p_outcome: string
          p_request: string
          p_student: string
          p_tenant: string
        }
        Returns: boolean
      }
      finish_ielts_tutorial_notice: {
        Args: {
          p_id: string
          p_lease: string
          p_outcome: string
          p_provider_id: string
          p_tenant: string
        }
        Returns: boolean
      }
      finish_uni_aws_lab_cleanup: {
        Args: {
          p_lease: string
          p_result: string
          p_session: string
          p_tenant: string
        }
        Returns: string
      }
      finish_uni_calendar_job: {
        Args: {
          p_error?: string
          p_event?: string
          p_join?: string
          p_lease: string
          p_session: string
        }
        Returns: undefined
      }
      finish_uni_mail_send: {
        Args: { p_accepted: boolean; p_message: string }
        Returns: undefined
      }
      finish_uni_teams_attendance: {
        Args: {
          p_error?: string
          p_lease: string
          p_rows?: Json
          p_session: string
        }
        Returns: undefined
      }
      finish_unipathway_microsoft_job: {
        Args: {
          p_error?: string
          p_job: string
          p_lease: string
          p_object?: string
          p_sku?: string
          p_upn?: string
        }
        Returns: undefined
      }
      get_ielts_coach_workspace: {
        Args: { p_role: string; p_tenant: string }
        Returns: Json
      }
      get_ielts_credential_workspace: {
        Args: { p_role: string; p_tenant: string }
        Returns: Json
      }
      get_ielts_programme_setup: {
        Args: { p_role: string; p_tenant: string }
        Returns: Json
      }
      get_ielts_study_workspace: {
        Args: { p_role: string; p_tenant: string }
        Returns: Json
      }
      get_ielts_tutorial_notices: {
        Args: { p_role: string; p_tenant: string }
        Returns: Json
      }
      get_ielts_tutorial_waitlist: {
        Args: { p_role: string; p_tenant: string }
        Returns: Json
      }
      get_ielts_tutorial_workspace: {
        Args: { p_role: string; p_tenant: string }
        Returns: Json
      }
      get_my_stemcoach_centre_link: {
        Args: Record<PropertyKey, never>
        Returns: {
          stemcoach_slug: string
        }[]
      }
      get_my_uni_room_hosts: { Args: Record<PropertyKey, never>; Returns: Json }
      get_my_unipathway_centre_card: { Args: { p_kind: string }; Returns: Json }
      get_my_unipathway_office_workspace: {
        Args: { p_role: string }
        Returns: Json
      }
      get_onboarding_application_status: {
        Args: { p_kind: string; p_user: string }
        Returns: Json
      }
      get_uni_agent_commission_candidates: {
        Args: { p_role: string; p_tenant: string }
        Returns: Json
      }
      get_uni_agent_commission_statement: {
        Args: { p_month: string; p_role: string; p_tenant: string }
        Returns: Json
      }
      get_uni_agent_network: {
        Args: { p_role: string; p_tenant: string }
        Returns: Json
      }
      get_uni_agent_referral_review: {
        Args: { p_id: string; p_role: string; p_tenant: string }
        Returns: Json
      }
      get_uni_agent_subagents: {
        Args: { p_role: string; p_tenant: string }
        Returns: Json
      }
      get_uni_cloud_lab_operations: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      get_uni_community_space: {
        Args: { m?: string; r: string; t: string; thread?: string }
        Returns: Json
      }
      get_uni_employer_privacy_release: {
        Args: { p_role: string; p_tenant: string }
        Returns: Json
      }
      get_uni_franchise_document_gate: {
        Args: { p_tenant: string }
        Returns: boolean
      }
      get_uni_franchise_receipt_review: {
        Args: { p_month: string; p_tenant: string }
        Returns: Json
      }
      get_uni_franchise_service_programmes: {
        Args: { p_plan: string; p_tenant: string }
        Returns: Json
      }
      get_uni_lab_lesson: { Args: { p_lab: string }; Returns: string }
      get_uni_lesson_labs: { Args: { p_lesson: string }; Returns: Json }
      get_uni_payment_recovery: {
        Args: { p_role: string; p_tenant: string }
        Returns: Json
      }
      get_uni_public_vacancies: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      get_uni_public_vacancy_review: {
        Args: { p_tenant: string }
        Returns: Json
      }
      get_uni_room_host_plan: { Args: { p_lesson: string }; Returns: Json }
      get_uni_session_register: { Args: { p_session: string }; Returns: Json }
      get_uni_teams_attendance: { Args: { p_session: string }; Returns: Json }
      get_uni_whatsapp_inbox: {
        Args: { p_role: string; p_tenant: string }
        Returns: Json
      }
      get_uni_workforce_evidence: {
        Args: { p_project: string; p_role: string; p_tenant: string }
        Returns: Json
      }
      get_uni_workforce_projects: {
        Args: { p_role: string; p_tenant: string }
        Returns: Json
      }
      get_unipathway_admission_options: {
        Args: { p_application: string }
        Returns: Json
      }
      get_unipathway_centre_cards: { Args: { p_kind: string }; Returns: Json }
      get_unipathway_daily_register: {
        Args: { p_date: string; p_module: string }
        Returns: Json
      }
      get_unipathway_exam_roster: {
        Args: { p_event: string; p_tenant: string }
        Returns: Json
      }
      get_unipathway_exam_session_plans: {
        Args: { p_limit?: number; p_offset?: number; p_tenant: string }
        Returns: Json
      }
      get_unipathway_facilities_followups: {
        Args: { p_tenant: string }
        Returns: Json
      }
      get_unipathway_facilities_register: {
        Args: { p_tenant: string }
        Returns: Json
      }
      get_unipathway_gross_preparation: {
        Args: { p_month: string; p_role: string }
        Returns: Json
      }
      get_unipathway_guardian_activity: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      get_unipathway_guardian_learning: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      get_unipathway_guardian_results: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      get_unipathway_guardian_scopes: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      get_unipathway_guardian_sharing: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      get_unipathway_guardian_staff_queue: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      get_unipathway_guided_audio: {
        Args: { p_session: string }
        Returns: Json
      }
      get_unipathway_january_pack_review: {
        Args: { m: string; t: string }
        Returns: Json
      }
      get_unipathway_learning_share_options: {
        Args: { p_plan: string }
        Returns: Json
      }
      get_unipathway_login_audit: {
        Args: { p_centre: string; p_days: number; p_email?: string }
        Returns: Json
      }
      get_unipathway_my_fee_invoices: {
        Args: Record<PropertyKey, never>
        Returns: {
          amount: number
          created_at: string
          due_date: string
          id: string
          paid: number
          sponsor_amount: number
          sponsor_name: string
          sponsor_paid: number
          status: string
          type: string
        }[]
      }
      get_unipathway_placement_options: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      get_unipathway_reviewed_allocation: {
        Args: { p_lecturer?: string; p_module: string }
        Returns: Json
      }
      get_unipathway_security_camera_inventory: {
        Args: { p_role: string; p_tenant: string }
        Returns: Json
      }
      get_unipathway_security_operations_rows: {
        Args: {
          p_event_id?: string
          p_kind: string
          p_limit?: number
          p_offset?: number
          p_tenant: string
        }
        Returns: Json
      }
      get_unipathway_site_operations: {
        Args: { p_kind: string; p_tenant: string }
        Returns: Json
      }
      get_unipathway_staff_access: {
        Args: { p_role: string; p_target: string }
        Returns: Json
      }
      get_unipathway_staff_directory_for_manager: {
        Args: { p_tenant: string }
        Returns: Json
      }
      get_unipathway_student_application_plans: {
        Args: { p_tenant: string }
        Returns: Json
      }
      get_unipathway_teaching_rates: {
        Args: { p_month: string; p_role: string }
        Returns: Json
      }
      get_unipathway_teaching_slots: { Args: { p_date: string }; Returns: Json }
      get_unipathway_teaching_timesheets: {
        Args: { p_month: string; p_role: string }
        Returns: Json
      }
      get_unipathway_teams_plan: { Args: { p_session: string }; Returns: Json }
      get_unipathway_tuition_director_roster: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      get_unipathway_tuition_report_share_options: {
        Args: { p_plan: string }
        Returns: Json
      }
      get_unipathway_tuition_reports: {
        Args: { p_plan: string }
        Returns: Json
      }
      get_unipathway_tuition_roster: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      get_unipathway_welfare_queue: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      get_unipathway_witnessed_muster: {
        Args: { p_tenant: string }
        Returns: Json
      }
      get_user_tenant_id: { Args: { _user_id: string }; Returns: string }
      global_partner_authorised: {
        Args: { p_partner: string; p_tenant: string }
        Returns: boolean
      }
      grant_unipathway_tech_lab_to_student: {
        Args: { p_module: string; p_student: string; p_until: string }
        Returns: boolean
      }
      guardian_learner_allowed: { Args: { p_link: string }; Returns: boolean }
      guardian_scope_allowed: {
        Args: { p_link: string; p_scope: string }
        Returns: boolean
      }
      guardian_staff_allowed: { Args: { p_link: string }; Returns: boolean }
      guided_audio_session: { Args: { p_path: string }; Returns: string }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      ingest_uni_mail: {
        Args: {
          p_at: string
          p_body: string
          p_box: string
          p_cc: string[]
          p_conversation: string
          p_direction: string
          p_from: string
          p_has_documents?: boolean
          p_provider: string
          p_subject: string
          p_to: string[]
        }
        Returns: string
      }
      ingest_uni_whatsapp_events: {
        Args: { p_events: Json; p_phone: string; p_tenant: string }
        Returns: number
      }
      invite_enrolled_unipathway_lab_class: {
        Args: { p_run: string }
        Returns: number
      }
      invite_enrolled_unipathway_lab_run: {
        Args: { p_run: string }
        Returns: number
      }
      invite_enrolled_unipathway_lecture: {
        Args: { p_session: string }
        Returns: number
      }
      is_academic_manager: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      is_lab_participant: { Args: { _session: string }; Returns: boolean }
      is_lab_teacher: { Args: { _user: string }; Returns: boolean }
      issue_unipathway_centre_card: {
        Args: {
          p_expiry: string
          p_id: string
          p_kind: string
          p_reference: string
          p_subject: string
        }
        Returns: Json
      }
      january_planner: {
        Args: { p?: Json; p_action?: string; p_role: string }
        Returns: Json
      }
      january_tutor_notes: {
        Args: { p_body?: string; p_id: string }
        Returns: Json
      }
      january_tutor_search: {
        Args: { p_filters: Json; p_offset: number; p_query: string }
        Returns: Json
      }
      join_interactive_lab: {
        Args: { p_code: string; p_location: string }
        Returns: string
      }
      list_attendance_corrections: { Args: { p_after?: string }; Returns: Json }
      list_uni_classroom_devices: { Args: { p_lesson?: string }; Returns: Json }
      list_uni_recruitment_evidence: {
        Args: { p_offset?: number }
        Returns: Json
      }
      list_uni_staff_recruitment: {
        Args: { p_offset?: number; p_status?: string }
        Returns: Json
      }
      list_unipathway_incomplete_centres: {
        Args: Record<PropertyKey, never>
        Returns: {
          id: string
          name: string
        }[]
      }
      list_unipathway_security_centres: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      lock_uni_agent_fee_attribution: {
        Args: { p_referral: string; p_tenant: string }
        Returns: string
      }
      lookup_unipathway_student_card: {
        Args: { p_module: string; p_reference: string }
        Returns: Json
      }
      manage_ielts_credential: {
        Args: {
          p_action: string
          p_id: string
          p_note?: string
          p_request: string
          p_revision: number
          p_role: string
          p_tenant: string
        }
        Returns: Json
      }
      manage_ielts_programme_setup: {
        Args: {
          p_action: string
          p_note: string
          p_request: string
          p_revision: number
          p_tenant: string
          p_track: string
        }
        Returns: Json
      }
      manage_ielts_study_record: {
        Args: {
          p_action: string
          p_minutes: number
          p_note: string
          p_record: string
          p_request: string
          p_revision: number
          p_role: string
          p_source: string
          p_source_hash: string
          p_source_kind: string
          p_student: string
          p_tenant: string
        }
        Returns: Json
      }
      manage_ielts_tutorial_slot: {
        Args: {
          p_action: string
          p_mode?: string
          p_request: string
          p_revision: number
          p_role: string
          p_room?: string
          p_slot: string
          p_start?: string
          p_tenant: string
          p_topic?: string
          p_tutor?: string
        }
        Returns: Json
      }
      manage_ielts_tutorial_waitlist: {
        Args: {
          p_action: string
          p_entry: string
          p_mode: string
          p_request: string
          p_revision: number
          p_tenant: string
          p_topic: string
        }
        Returns: Json
      }
      manage_uni_agent_network: {
        Args: {
          p_action: string
          p_payload: Json
          p_request: string
          p_role: string
          p_tenant: string
        }
        Returns: Json
      }
      manage_uni_corporate_training: {
        Args: {
          p_action: string
          p_capacity?: number
          p_course?: string
          p_employer?: string
          p_evidence?: string
          p_offer?: string
          p_refs?: string[]
          p_revision?: number
          p_tenant: string
        }
        Returns: Json
      }
      mark_uni_session_attendance: {
        Args: {
          p_mark: string
          p_note: string
          p_revision: number
          p_session: string
          p_source: string
          p_student: string
        }
        Returns: number
      }
      mutate_unipathway_exam_roster: {
        Args: {
          p_action: string
          p_attested: boolean
          p_event: string
          p_expected_revision: number
          p_programme: string
          p_request_id: string
          p_seat: string
          p_student: string
          p_tenant: string
        }
        Returns: Json
      }
      my_quiz_attempts: { Args: Record<PropertyKey, never>; Returns: Json }
      my_unipathway_tech_lab_modules: {
        Args: Record<PropertyKey, never>
        Returns: {
          module_id: string
        }[]
      }
      my_unipathway_welfare_replies: {
        Args: { p_request: string }
        Returns: Json
      }
      my_unipathway_welfare_requests: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      note_unipathway_whiteboard_view: {
        Args: { p_board: string }
        Returns: undefined
      }
      observe_uni_classroom_device: {
        Args: {
          p_condition: string
          p_id: string
          p_lesson: string
          p_note: string
          p_revision: number
        }
        Returns: number
      }
      observe_unipathway_access_card: {
        Args: {
          p_direction: string
          p_gate: string
          p_observed: boolean
          p_reference: string
          p_request: string
          p_tenant: string
        }
        Returns: Json
      }
      observe_unipathway_witnessed_muster: {
        Args: {
          p_event: string
          p_note: string
          p_person: string
          p_point: string
          p_request: string
          p_revision: number
          p_status: string
          p_tenant: string
          p_witnessed: boolean
        }
        Returns: Json
      }
      open_interactive_lab: {
        Args: { p_kind: string; p_title: string }
        Returns: {
          activity_id: string | null
          activity_revision: number
          broadcast: NonNullable<Json>
          created_at: string
          created_by: string
          ended_at: string | null
          id: string
          join_code: string
          kind: string
          locked: boolean
          status: string
          tenant_id: string
          title: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "interactive_lab_sessions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      open_uni_lesson_lab: {
        Args: { p_kind: string; p_lesson: string; p_title: string }
        Returns: string
      }
      oq_review_course: { Args: { p: Json }; Returns: Json }
      oq_stage_v1: { Args: { p_event: Json }; Returns: Json }
      prepare_uni_aws_lab_broker: {
        Args: {
          p_fleet: string
          p_region: string
          p_session: string
          p_stack: string
          p_student: string
          p_tenant: string
        }
        Returns: string
      }
      prepare_unipathway_account_invitation: {
        Args: {
          p_email: string
          p_name: string
          p_permissions?: Json
          p_role: string
          p_tenant?: string
        }
        Returns: Json
      }
      prepare_unipathway_gross_batch: {
        Args: { p_fingerprint: string; p_id: string; p_month: string }
        Returns: Json
      }
      prepare_unipathway_public_message: {
        Args: {
          p_channel: string
          p_email_digest: string
          p_global_digest: string
          p_payload: Json
          p_request: string
        }
        Returns: Json
      }
      preview_unipathway_teaching_remuneration: {
        Args: { p_month: string }
        Returns: Json
      }
      process_local_education_events: {
        Args: { p_limit?: number; p_tenant: string }
        Returns: number
      }
      propose_uni_centre_feedback: {
        Args: { p_body: string; p_request: string; p_title: string }
        Returns: {
          body: string
          created_at: string
          id: string
          proposed_by: string
          review_reference: string
          reviewed_at: string | null
          reviewed_by: string | null
          revision: number
          status: string
          tenant_id: string
          title: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "uni_centre_feedback"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      propose_unipathway_teaching_rate: {
        Args: {
          p_basis: string
          p_from: string
          p_id: string
          p_lecturer: string
          p_rate: number
          p_reference: string
          p_until: string
        }
        Returns: Json
      }
      publish_uni_public_vacancy: {
        Args: {
          p_city: string
          p_employer: string
          p_expires: string
          p_opportunity: string
          p_reference: string
          p_summary: string
          p_tenant: string
          p_title: string
        }
        Returns: string
      }
      publish_unipathway_assessment_brief: {
        Args: { p_brief: string }
        Returns: undefined
      }
      publish_unipathway_course_material: {
        Args: { p_material: string }
        Returns: Json
      }
      publish_unipathway_january_pack: {
        Args: {
          expected_revision: number
          lid: string
          m: string
          note: string
          t: string
        }
        Returns: Json
      }
      publish_unipathway_mock: { Args: { p_mock: string }; Returns: undefined }
      purge_uni_whatsapp_events: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      queue_uni_mail: { Args: { p_message: string }; Returns: undefined }
      read_ielts_tutorial_notice: {
        Args: { p_id: string; p_role: string; p_tenant: string }
        Returns: string
      }
      read_study_profile: {
        Args: { p_application: string; p_role: string }
        Returns: Json
      }
      read_uni_mail_alert: { Args: { p_id: string }; Returns: undefined }
      reconcile_uni_agent_tuition_receipt: {
        Args: {
          p_currency: string
          p_payment: string
          p_reference: string
          p_tenant: string
        }
        Returns: string
      }
      reconcile_unipathway_reserved_stripe_payment: {
        Args: {
          p_amount_minor: number
          p_attempt: string
          p_currency: string
          p_event_id: string
          p_intent_id: string
          p_invoice_id: string
          p_live: boolean
          p_student_id: string
          p_tenant_id: string
        }
        Returns: Json
      }
      record_onboarding_application_event: {
        Args: {
          p_action: string
          p_kind: string
          p_note?: string
          p_snapshot: Json
          p_user: string
        }
        Returns: undefined
      }
      record_onboarding_module_registration: {
        Args: { p_enrolment: string; p_module: string; p_status: string }
        Returns: undefined
      }
      record_unipathway_appeal_review: {
        Args: {
          p_appeal: string
          p_feedback?: string
          p_raw_score: number
          p_reasoning: string
          p_recommendation: string
        }
        Returns: undefined
      }
      record_unipathway_facility_check: {
        Args: {
          p_asset: string
          p_code: string
          p_condition: string
          p_floor: string
          p_location: string
          p_next: string
          p_note: string
          p_plan: string
          p_previous: string
          p_request: string
          p_tenant: string
          p_type: string
          p_x: number
          p_y: number
        }
        Returns: Json
      }
      record_unipathway_human_mark: {
        Args: { p_attempt: string; p_criteria: Json; p_feedback: string }
        Returns: number
      }
      record_unipathway_reviewed_allocation: {
        Args: {
          p_expected: string
          p_id: string
          p_lecturer: string
          p_module: string
          p_note: string
          p_review: string
          p_scope: Json
        }
        Returns: Json
      }
      record_unipathway_stripe_payment: {
        Args: {
          p_amount_minor: number
          p_currency: string
          p_event_id: string
          p_intent_id: string
          p_invoice_id: string
          p_live: boolean
          p_student_id: string
          p_tenant_id: string
        }
        Returns: Json
      }
      register_partner_document: {
        Args: { p_name: string; p_partner: string; p_path: string }
        Returns: string
      }
      register_uni_mail_document: {
        Args: { p_name: string; p_path: string; p_thread: string }
        Returns: string
      }
      register_unipathway_access_card: {
        Args: {
          p_holder: string
          p_note: string
          p_reference: string
          p_request: string
          p_tenant: string
          p_until: string
        }
        Returns: Json
      }
      register_unipathway_native_device: {
        Args: { p_id: string; p_platform: string; p_token: string }
        Returns: undefined
      }
      release_unipathway_assessment_mark: {
        Args: { p_attempt: string }
        Returns: undefined
      }
      remind_uni_mail_tasks: { Args: { p_tenant: string }; Returns: number }
      remove_uni_mail_member: {
        Args: { p_box: string; p_member: string }
        Returns: undefined
      }
      report_uni_aws_worker_health: {
        Args: {
          p_fleet: string
          p_healthy: boolean
          p_region: string
          p_stack: string
          p_tenant: string
        }
        Returns: boolean
      }
      request_attendance_correction: {
        Args: {
          p_id: string
          p_reason: string
          p_record: string
          p_status: Database["public"]["Enums"]["attendance_status"]
        }
        Returns: string
      }
      request_uni_aws_lab_stop: { Args: { p_session: string }; Returns: string }
      request_uni_teams_attendance: {
        Args: { p_session: string }
        Returns: string
      }
      request_unipathway_assessment_resubmission: {
        Args: { p_attempt: string; p_guidance: string }
        Returns: undefined
      }
      request_unipathway_grade_appeal: {
        Args: { p_attempt: string; p_details: string; p_grounds: string }
        Returns: string
      }
      request_unipathway_lab_help: {
        Args: { p_message: string; p_session: string }
        Returns: string
      }
      request_unipathway_lab_support: {
        Args: { p_message: string; p_request: string }
        Returns: string
      }
      request_unipathway_lms_lab: {
        Args: { p_class_run?: string; p_mode: string; p_template: string }
        Returns: string
      }
      request_unipathway_managed_lab: {
        Args: { p_class_run?: string; p_mode: string; p_offering: string }
        Returns: string
      }
      request_unipathway_microsoft_account: {
        Args: { p_user: string }
        Returns: string
      }
      request_unipathway_recordings: {
        Args: { p_session: string }
        Returns: undefined
      }
      reserve_ielts_coach_request: {
        Args: { p_request: string; p_student: string; p_tenant: string }
        Returns: string
      }
      reserve_unipathway_coursework_file: {
        Args: {
          p_brief: string
          p_mime: string
          p_name: string
          p_size: number
        }
        Returns: {
          attempt_id: string | null
          brief_id: string
          byte_size: number
          created_at: string
          file_name: string
          id: string
          mime_type: string
          storage_path: string
          student_id: string
          tenant_id: string
        }
        SetofOptions: {
          from: "*"
          to: "unipathway_coursework_uploads"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      reserve_unipathway_invoice_payment: {
        Args: {
          p_amount_minor: number
          p_invoice: string
          p_mode: string
          p_provider: string
          p_student: string
          p_tenant: string
        }
        Returns: Json
      }
      respond_to_unipathway_welfare_request: {
        Args: { p_message: string; p_nonce: string; p_request: string }
        Returns: Json
      }
      respond_unipathway_hand_raise: {
        Args: { p_action: string; p_session: string; p_student: string }
        Returns: undefined
      }
      resume_unipathway_centre_setup: {
        Args: { p_tenant: string }
        Returns: string
      }
      review_attendance_correction: {
        Args: { p_decision: string; p_id: string; p_reason: string }
        Returns: string
      }
      review_education_knowledge: {
        Args: {
          p_decision: string
          p_document: string
          p_expected_revision: number
        }
        Returns: number
      }
      review_onboarding_teaching_competency: {
        Args: {
          p_decision: string
          p_declaration: Json
          p_evidence: string
          p_lecturer: string
          p_slot: number
        }
        Returns: undefined
      }
      review_production_check: {
        Args: {
          p_check: string
          p_evidence?: string
          p_notes?: string
          p_revision: number
          p_status: string
          p_valid_until?: string
        }
        Returns: number
      }
      review_tutor_intake: {
        Args: {
          p_action?: string
          p_id?: string
          p_offset?: number
          p_plan?: Json
          p_query?: string
          p_revision?: number
        }
        Returns: Json
      }
      review_uni_agent_commission_line: {
        Args: {
          p_decision: string
          p_expected_amount: number
          p_line: string
          p_reference: string
          p_tenant: string
        }
        Returns: string
      }
      review_uni_calendar_delivery: {
        Args: { p_session: string }
        Returns: undefined
      }
      review_uni_centre_feedback: {
        Args: {
          p_action: string
          p_feedback: string
          p_reference: string
          p_revision: number
        }
        Returns: {
          body: string
          created_at: string
          id: string
          proposed_by: string
          review_reference: string
          reviewed_at: string | null
          reviewed_by: string | null
          revision: number
          status: string
          tenant_id: string
          title: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "uni_centre_feedback"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      review_uni_franchise_service_request: {
        Args: {
          p_decision: string
          p_plan: string
          p_rate: number
          p_ref: string
          p_request: string
          p_tenant: string
        }
        Returns: Json
      }
      review_uni_mark_revision: {
        Args: {
          p_action: string
          p_attempt: string
          p_rationale?: string
          p_revision: number
        }
        Returns: undefined
      }
      review_uni_staff_recruitment: {
        Args: { p_id: string; p_revision: number; p_status: string }
        Returns: Json
      }
      review_uni_whatsapp_event: {
        Args: { p_event: string; p_role: string; p_tenant: string }
        Returns: string
      }
      review_uni_workforce_evidence: {
        Args: {
          p_kind: string
          p_project: string
          p_project_revision: number
          p_reference: string
          p_revision: number
          p_state: string
          p_tenant: string
          p_valid_until: string
        }
        Returns: Json
      }
      review_unipathway_course_offer: {
        Args: {
          p_availability: string
          p_entry: string
          p_evidence: string
          p_fees: string
          p_intake: string
          p_key: string
          p_publish: boolean
          p_revision: number
          p_until: string
        }
        Returns: number
      }
      review_unipathway_course_specification: {
        Args: { p_decision: string; p_spec: string }
        Returns: undefined
      }
      review_unipathway_gross_batch: {
        Args: {
          p_decision: string
          p_fingerprint: string
          p_id: string
          p_note: string
        }
        Returns: Json
      }
      review_unipathway_lab_code: {
        Args: { p_feedback: string; p_student: string; p_task: string }
        Returns: undefined
      }
      review_unipathway_lab_practice_note: {
        Args: { p_feedback: string; p_note: string }
        Returns: undefined
      }
      review_unipathway_lab_task: {
        Args: {
          p_approved: boolean
          p_feedback: string
          p_session: string
          p_task: string
        }
        Returns: undefined
      }
      review_unipathway_learning_attempt: {
        Args: { p_attempt: string; p_feedback: string; p_outcome: string }
        Returns: undefined
      }
      review_unipathway_material_rights: {
        Args: { p_decision: string; p_right: string }
        Returns: undefined
      }
      review_unipathway_recording: {
        Args: { p_artifact: string; p_expected: string; p_status: string }
        Returns: undefined
      }
      review_unipathway_teaching_rate: {
        Args: { p_decision: string; p_id: string; p_note: string }
        Returns: Json
      }
      review_unipathway_teaching_timesheet: {
        Args: {
          p_claim: string
          p_decision: string
          p_note: string
          p_revision: number
        }
        Returns: Json
      }
      review_unipathway_tech_lab_module: {
        Args: { p_enabled: boolean; p_module: string; p_reference: string }
        Returns: boolean
      }
      review_unipathway_welfare_request: {
        Args: {
          p_expected_revision: number
          p_internal_note: string
          p_request: string
          p_status: string
        }
        Returns: Json
      }
      revoke_unipathway_access_card: {
        Args: {
          p_card: string
          p_note: string
          p_request: string
          p_tenant: string
        }
        Returns: Json
      }
      revoke_unipathway_centre_card: {
        Args: { p_id: string; p_note: string }
        Returns: Json
      }
      revoke_unipathway_native_device: {
        Args: { p_id: string }
        Returns: undefined
      }
      revoke_unipathway_tech_lab: {
        Args: { p_module: string; p_student: string }
        Returns: boolean
      }
      same_tenant: { Args: { t: string }; Returns: boolean }
      save_education_knowledge: {
        Args: {
          p_document?: string
          p_expected_revision?: number
          p_reference: string
          p_tenant: string
          p_text: string
          p_title: string
          p_visibility: string
        }
        Returns: string
      }
      save_my_uni_room_host: {
        Args: {
          p_checks: Json
          p_lesson: string
          p_note: string
          p_revision: number
          p_state: string
        }
        Returns: number
      }
      save_quiz_answers: {
        Args: { p_answers: Json; p_attempt_id: string }
        Returns: Json
      }
      save_tutor_intake: {
        Args: { p_digest: string; p_form: Json; p_id: string }
        Returns: string
      }
      save_uni_calendar_class: {
        Args: {
          p_cancel?: boolean
          p_end: string
          p_id: string
          p_module: string
          p_organiser: string
          p_revision?: number
          p_start: string
          p_students: string[]
          p_title: string
        }
        Returns: string
      }
      save_uni_classroom_device: {
        Args: {
          p_asset: string
          p_id: string
          p_kind: string
          p_label: string
          p_lifecycle: string
          p_revision: number
          p_room: string
        }
        Returns: number
      }
      save_uni_delivery_class: {
        Args: {
          p_delivery: string
          p_end: string
          p_id: string
          p_module: string
          p_organiser: string
          p_remote_students: string[]
          p_revision?: number
          p_room: string
          p_start: string
          p_students: string[]
          p_title: string
        }
        Returns: string
      }
      save_uni_mail_draft: {
        Args: {
          p_body: string
          p_box: string
          p_request?: string
          p_subject: string
          p_thread?: string
          p_to: string[]
        }
        Returns: string
      }
      save_uni_mail_task: {
        Args: {
          p_assignee: string
          p_due?: string
          p_status?: string
          p_task?: string
          p_thread: string
          p_title: string
        }
        Returns: string
      }
      save_uni_marking_draft: {
        Args: {
          p_attempt: string
          p_criteria: Json
          p_feedback: string
          p_guidance: string
          p_revision: number
        }
        Returns: {
          attempt_id: string
          criteria: NonNullable<Json>
          feedback: string
          guidance: string
          marker_id: string
          revision: number
          tenant_id: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "uni_marking_drafts"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      save_uni_recruitment_evidence: {
        Args: {
          p_action: string
          p_enquiry_revision: number
          p_id: string
          p_kind: string
          p_reference?: string
          p_revision: number
        }
        Returns: Json
      }
      save_unipathway_daily_mark: {
        Args: {
          p_date: string
          p_module: string
          p_status: Database["public"]["Enums"]["attendance_status"]
          p_student: string
        }
        Returns: string
      }
      save_unipathway_lab_code: {
        Args: { p_code: string; p_submit?: boolean; p_task: string }
        Returns: {
          saved_revision: number
          saved_status: string
        }[]
      }
      save_unipathway_lab_practice_note: {
        Args: { p_notes: string; p_submit?: boolean; p_task: string }
        Returns: string
      }
      save_unipathway_onboarding_draft: {
        Args: {
          p_documents: Json
          p_form: Json
          p_id: string
          p_revision: number
          p_step: number
        }
        Returns: {
          documents: NonNullable<Json>
          form_data: NonNullable<Json>
          id: string
          revision: number
          step: number
          tenant_id: string | null
          updated_at: string
          updated_by: string
        }
        SetofOptions: {
          from: "*"
          to: "unipathway_onboarding_drafts"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      save_unipathway_teams_plan: {
        Args: {
          p_duration: number
          p_groups: Json
          p_instructions: string
          p_revision: number
          p_session: string
        }
        Returns: number
      }
      save_unipathway_whiteboard_snapshot: {
        Args: { p_board: string; p_shapes: Json; p_through_sequence: number }
        Returns: undefined
      }
      scan_ielts_tutorial_notices: {
        Args: { p_tenant: string }
        Returns: number
      }
      school_highlights: {
        Args: Record<PropertyKey, never>
        Returns: {
          category: string
          excerpt: string
        }[]
      }
      school_trial_agenda: {
        Args: { p_staff?: boolean }
        Returns: {
          delivery: string
          holder: string
          id: string
          starts: string
          track: string
          tutor: string
        }[]
      }
      school_trial_change: {
        Args: {
          p_action: string
          p_bio?: string
          p_delivery?: string
          p_id?: string
          p_seats?: number
          p_starts?: string
          p_track?: string
          p_tutor?: string
        }
        Returns: string
      }
      school_trial_times: {
        Args: { p_delivery: string; p_track: string }
        Returns: {
          available: number
          bio: string
          id: string
          mine: boolean
          starts: string
          tutor: string
        }[]
      }
      search_education_chunks: {
        Args: { p_limit?: number; p_query: string }
        Returns: {
          chunk_index: number
          document_id: string
          excerpt: string
          rank: number
          revision: number
          source_reference: string
          title: string
        }[]
      }
      search_education_knowledge: {
        Args: { p_course?: string; p_module?: string; p_query: string }
        Returns: {
          content_reference: string
          course_id: string
          id: string
          module_id: string
          rank: number
          source_type: string
          title: string
          version: string
          visibility: string
        }[]
      }
      seed_uni_remaining_launch_checks: {
        Args: { p_tenant: string }
        Returns: undefined
      }
      seed_unipathway_launch_gates: {
        Args: { p_tenant: string }
        Returns: undefined
      }
      send_unipathway_guardian_message: {
        Args: { p_body: string; p_link: string }
        Returns: undefined
      }
      send_unipathway_guardian_message_once: {
        Args: { p_body: string; p_link: string; p_request: string }
        Returns: string
      }
      set_ielts_notice_preference: {
        Args: {
          p_enabled: boolean
          p_revision: number
          p_role: string
          p_tenant: string
        }
        Returns: Json
      }
      set_ielts_tutorial_participant: {
        Args: {
          p_enabled: boolean
          p_kind: string
          p_request: string
          p_role: string
          p_tenant: string
          p_user: string
        }
        Returns: Json
      }
      set_unipathway_guardian_result_sharing: {
        Args: { p_link: string; p_share: boolean }
        Returns: undefined
      }
      set_unipathway_guardian_scope: {
        Args: { p_link: string; p_scope: string; p_share: boolean }
        Returns: undefined
      }
      set_unipathway_guided_audio: {
        Args: {
          p_path: string
          p_playing: boolean
          p_position: number
          p_revision: number
          p_session: string
          p_title: string
        }
        Returns: Json
      }
      set_unipathway_hand_raise: {
        Args: { p_action: string; p_session: string }
        Returns: string
      }
      set_unipathway_learning_share: {
        Args: { p_link: string; p_plan: string; p_share: boolean }
        Returns: undefined
      }
      set_unipathway_staff_access: {
        Args: {
          p_expected_revision: number
          p_overrides: Json
          p_role: string
          p_target: string
        }
        Returns: Json
      }
      set_unipathway_tuition_report_share: {
        Args: { p_link: string; p_plan: string; p_share: boolean }
        Returns: undefined
      }
      share_ielts_credential: {
        Args: {
          p_enabled: boolean
          p_id: string
          p_revision: number
          p_tenant: string
        }
        Returns: Json
      }
      sign_unipathway_visitor: {
        Args: {
          p_accept: boolean
          p_gate: string
          p_host: string
          p_kind: string
          p_name: string
          p_purpose: string
          p_request: string
          p_signature: string
          p_tenant: string
        }
        Returns: Json
      }
      start_quiz_attempt: { Args: { p_quiz_id: string }; Returns: Json }
      start_unipathway_direct_conversation: {
        Args: { p_recipient: string }
        Returns: string
      }
      start_unipathway_witnessed_muster: {
        Args: {
          p_kind: string
          p_reference: string
          p_reported: boolean
          p_request: string
          p_tenant: string
        }
        Returns: Json
      }
      submit_my_unipathway_welfare_request: {
        Args: { p_category: string; p_message: string; p_urgency: string }
        Returns: Json
      }
      submit_quiz_attempt: {
        Args: { p_answers: Json; p_attempt_id: string }
        Returns: Json
      }
      submit_uni_franchise_service_request: {
        Args: {
          p_end: string
          p_kind: string
          p_minutes: number
          p_plan: string
          p_programme: string
          p_ref: string
          p_request: string
          p_start: string
          p_students: number
          p_tenant: string
        }
        Returns: Json
      }
      submit_unipathway_assessment: {
        Args: { p_brief: string; p_evidence: string }
        Returns: string
      }
      submit_unipathway_class_question: {
        Args: { p_body: string; p_session: string }
        Returns: string
      }
      submit_unipathway_coursework: {
        Args: {
          p_brief: string
          p_evidence: string
          p_request: string
          p_uploads: string[]
        }
        Returns: string
      }
      submit_unipathway_lab_task: {
        Args: { p_note: string; p_session: string; p_task: string }
        Returns: undefined
      }
      submit_unipathway_learning_attempt: {
        Args: {
          p_help: boolean
          p_id: string
          p_response: string
          p_task: string
        }
        Returns: string
      }
      submit_unipathway_teaching_timesheet: {
        Args: {
          p_date: string
          p_evidence: string
          p_expected_updated_at: string
          p_minutes: number
          p_schedule: string
        }
        Returns: Json
      }
      touch_interactive_lab: {
        Args: {
          p_activity: string
          p_hand: boolean
          p_session: string
          p_status: string
        }
        Returns: undefined
      }
      tutor_mail_attempt: {
        Args: { p_accepted?: boolean; p_id: string; p_lease: string }
        Returns: Json
      }
      uni_aws_worker_ready: {
        Args: {
          p_fleet: string
          p_region: string
          p_stack: string
          p_tenant: string
        }
        Returns: boolean
      }
      uni_book_audio: {
        Args: {
          p_action: string
          p_audio?: string
          p_book: string
          p_id?: string
          p_mime?: string
          p_role: string
        }
        Returns: Json
      }
      uni_calendar_candidates: { Args: { p_module: string }; Returns: Json }
      uni_calendar_manage: { Args: { p_session: string }; Returns: boolean }
      uni_calendar_read: { Args: { p_session: string }; Returns: boolean }
      uni_campus: {
        Args: {
          p_action: string
          p_asset?: string
          p_due?: string
          p_loan?: string
          p_student?: string
        }
        Returns: Json
      }
      uni_case_transport: {
        Args: {
          p_action: string
          p_id: string
          p_nonce: string
          p_sender: string
        }
        Returns: Json
      }
      uni_case_work: {
        Args: {
          p_action: string
          p_args?: Json
          p_centre: string
          p_role: string
        }
        Returns: Json
      }
      uni_course_studio: {
        Args: {
          p_action: string
          p_body?: string
          p_id?: string
          p_member?: string
          p_module?: string
          p_note?: string
          p_revision?: number
          p_role: string
          p_title?: string
        }
        Returns: Json
      }
      uni_delivery_evidence: { Args: Record<PropertyKey, never>; Returns: Json }
      uni_department_mail: {
        Args: {
          p_centre: string
          p_message?: string
          p_page?: number
          p_role: string
          p_search?: string
        }
        Returns: Json
      }
      uni_email_history: {
        Args: {
          p_audit?: boolean
          p_centre: string
          p_folder?: string
          p_message?: string
          p_page?: number
          p_search?: string
        }
        Returns: Json
      }
      uni_join_subject_lab: {
        Args: {
          p_code: string
          p_kind: string
          p_location: string
          p_role: string
        }
        Returns: string
      }
      uni_lab_allowed: {
        Args: { k: string; persona_filter?: string; teaching?: boolean }
        Returns: boolean
      }
      uni_lab_permissions: {
        Args: {
          p_action?: string
          p_enabled?: boolean
          p_kind?: string
          p_member?: string
          p_persona?: string
          p_role: string
        }
        Returns: Json
      }
      uni_lab_session_scope: {
        Args: { k?: string; sid: string; t: string; teacher: boolean }
        Returns: boolean
      }
      uni_learning_thread: {
        Args: {
          p_body?: string
          p_id?: string
          p_kind: string
          p_learner?: string
          p_personal?: boolean
          p_target: string
          p_teacher: boolean
        }
        Returns: Json
      }
      uni_lesson_checks: {
        Args: {
          p_action: string
          p_data?: Json
          p_lesson: string
          p_revision: number
          p_role: string
        }
        Returns: Json
      }
      uni_mail_access: {
        Args: { p_box: string; p_send?: boolean }
        Returns: boolean
      }
      uni_mail_member_directory: {
        Args: Record<PropertyKey, never>
        Returns: {
          can_send: boolean
          full_name: string
          mailbox_id: string
          user_id: string
        }[]
      }
      uni_mail_storage_access: {
        Args: { p_name: string; p_write?: boolean }
        Returns: boolean
      }
      uni_mail_thread_access: {
        Args: { p_send?: boolean; p_thread: string }
        Returns: boolean
      }
      uni_notebook: {
        Args: {
          p_action: string
          p_attempt?: string
          p_help?: boolean
          p_pages?: Json
          p_revision?: number
          p_task: string
        }
        Returns: Json
      }
      uni_overdue_count: {
        Args: { p_centre: string; p_role: string }
        Returns: number
      }
      uni_personal_book: {
        Args: {
          p_action: string
          p_pages?: Json
          p_revision?: number
          p_role: string
          p_title?: string
        }
        Returns: Json
      }
      uni_report_integration_health: {
        Args: {
          p_centre: string
          p_environment: string
          p_event: string
          p_integration: string
          p_observed: string
          p_outcome: string
          p_provider: string
          p_reason: string
        }
        Returns: string
      }
      uni_report_link: {
        Args: { p_latency: number; p_link: string; p_loss: number }
        Returns: undefined
      }
      uni_reviewed_creator_material: {
        Args: { p_draft?: string; p_module: string; p_revision?: number }
        Returns: Json
      }
      unipathway_approve_exam_session_plan: {
        Args: {
          p_event: string
          p_expected_revision: number
          p_request_id: string
          p_tenant: string
        }
        Returns: Json
      }
      unipathway_checkout_centre_visitor: {
        Args: {
          p_gate: string
          p_request_id: string
          p_tenant: string
          p_visitor: string
        }
        Returns: Json
      }
      unipathway_conversation_members: {
        Args: { p_conversation: string }
        Returns: {
          full_name: string
          user_id: string
        }[]
      }
      unipathway_guardian_can_read_results: {
        Args: { p_student: string; p_tenant: string }
        Returns: boolean
      }
      unipathway_guardian_link_scope: {
        Args: {
          p_parent: string
          p_staff: boolean
          p_student: string
          p_tenant: string
        }
        Returns: boolean
      }
      unipathway_institutional_access: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      unipathway_is_messaging_staff: {
        Args: { p_user: string }
        Returns: boolean
      }
      unipathway_lab_can_view_session: {
        Args: { p_session: string }
        Returns: boolean
      }
      unipathway_lab_staff_can_manage: {
        Args: { p_module: string }
        Returns: boolean
      }
      unipathway_lab_student_enrolled: {
        Args: { p_module: string }
        Returns: boolean
      }
      unipathway_message_directory: {
        Args: { p_search?: string }
        Returns: {
          full_name: string
          role_label: string
          user_id: string
        }[]
      }
      unipathway_module_organisers: {
        Args: { p_module: string }
        Returns: {
          display_name: string
          user_id: string
        }[]
      }
      unipathway_placement_access: { Args: { p_id: string }; Returns: boolean }
      unipathway_placement_manager: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      unipathway_private_attachment_allowed: {
        Args: { p_path: string }
        Returns: boolean
      }
      unipathway_record_facilities_followup: {
        Args: {
          p_kind: string
          p_payload: Json
          p_request: string
          p_tenant: string
        }
        Returns: Json
      }
      unipathway_record_facilities_item: {
        Args: {
          p_kind: string
          p_payload: Json
          p_request_id: string
          p_tenant: string
        }
        Returns: Json
      }
      unipathway_register_centre_visitor: {
        Args: {
          p_gate: string
          p_id_attested: boolean
          p_name: string
          p_purpose: string
          p_request_id: string
          p_tenant: string
        }
        Returns: Json
      }
      unipathway_save_exam_session_plan: {
        Args: {
          p_candidates: number
          p_capacity: number
          p_emergency: boolean
          p_entries: boolean
          p_event: string
          p_expected_revision: number
          p_identity: boolean
          p_invigilators: number
          p_request_id: string
          p_seating: boolean
          p_submit: boolean
          p_tenant: string
        }
        Returns: Json
      }
      unipathway_student_verified_employer: {
        Args: { _org: string; _tenant: string }
        Returns: boolean
      }
      unipathway_task_assignees: {
        Args: Record<PropertyKey, never>
        Returns: {
          full_name: string
          user_id: string
        }[]
      }
      unipathway_verified_employer_member: {
        Args: { _org: string; _user: string }
        Returns: boolean
      }
      update_uni_mail_thread: {
        Args: {
          p_assignee: string
          p_due?: string
          p_priority: string
          p_status: string
          p_thread: string
        }
        Returns: undefined
      }
      update_unipathway_centre_branding: {
        Args: {
          p_accent: string
          p_brand: string
          p_logo: string
          p_primary: string
          p_tenant: string
        }
        Returns: Json
      }
      verify_certificate: {
        Args: { _cert_number: string }
        Returns: {
          awarding_body: string
          certificate_number: string
          created_at: string
          expiry_date: string | null
          grade: string | null
          id: string
          issue_date: string
          level: string
          programme_title: string
          status: string
          student_name: string
          tenant_id: string | null
          updated_at: string
        }[]
        SetofOptions: {
          from: "*"
          to: "certificate_verifications"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      verify_ielts_study_time: { Args: { p_code: string }; Returns: Json }
      verify_unipathway_certificate_status: {
        Args: { p_number: string }
        Returns: Json
      }
      verify_unipathway_guardian_link: {
        Args: {
          p_parent_email: string
          p_reference: string
          p_student_email: string
        }
        Returns: undefined
      }
      withdraw_uni_public_vacancy: {
        Args: { p_post: string; p_tenant: string }
        Returns: string
      }
      withdraw_unipathway_course_offer: {
        Args: { p_evidence: string; p_key: string; p_revision: number }
        Returns: undefined
      }
      withdraw_unipathway_tuition_report: {
        Args: { p_id: string; p_plan: string }
        Returns: string
      }
    }
    Enums: {
      app_role:
        | "superadmin"
        | "centre_director"
        | "admissions_admin"
        | "lecturer"
        | "programme_leader"
        | "iqa_officer"
        | "exams_officer"
        | "finance_officer"
        | "marketing_officer"
        | "agent"
        | "student"
        | "university_partner"
        | "employer_partner"
        | "parent_guardian"
        | "assessor"
        | "awarding_body_eqa"
        | "welfare_officer"
        | "hr_officer"
        | "office_admin"
        | "secretary"
        | "security_officer"
      application_stage:
        | "lead"
        | "contacted"
        | "qualified"
        | "applied"
        | "under_review"
        | "conditional_offer"
        | "unconditional_offer"
        | "deposit_paid"
        | "enrolled"
        | "lost"
        | "deferred"
      attendance_status: "present" | "absent" | "late" | "excused"
      awarding_body:
        | "OTHM"
        | "QUALIFI"
        | "IAB"
        | "INDEPENDENT_PREPARATION"
        | "UNIPATHWAY_DRAFT"
      expense_category:
        | "cloud_hosting"
        | "api_services"
        | "development"
        | "staff_salary"
        | "staff_bonus"
        | "marketing"
        | "advertising"
        | "utility"
        | "rent"
        | "internet"
        | "phone"
        | "fuel"
        | "travel"
        | "office_supplies"
        | "software_licenses"
        | "insurance"
        | "legal"
        | "accounting"
        | "agent_commission"
        | "maintenance"
        | "equipment"
        | "training"
        | "subscriptions"
        | "bank_charges"
        | "taxes"
        | "miscellaneous"
        | "university_referral_income"
      expense_payment_method:
        | "cash"
        | "bank_transfer"
        | "credit_card"
        | "debit_card"
        | "cheque"
        | "raast"
        | "nayapay"
        | "sadapay"
        | "jazzcash"
        | "easypaisa"
        | "petty_cash"
        | "other"
      invoice_status: "paid" | "partial" | "overdue" | "pending" | "refunded"
      invoice_type: "tuition" | "exam" | "deposit" | "commission"
      payment_method:
        | "bank_transfer"
        | "raast"
        | "nayapay"
        | "sadapay"
        | "bank_alfalah"
        | "stripe"
        | "other"
      programme_status: "active" | "draft" | "archived"
      question_type: "mcq" | "true_false" | "short_answer"
      quiz_status: "draft" | "published" | "archived"
      tenant_plan: "starter" | "professional" | "enterprise"
      tenant_status: "active" | "suspended" | "onboarding"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: [
        "superadmin",
        "centre_director",
        "admissions_admin",
        "lecturer",
        "programme_leader",
        "iqa_officer",
        "exams_officer",
        "finance_officer",
        "marketing_officer",
        "agent",
        "student",
        "university_partner",
        "employer_partner",
        "parent_guardian",
        "assessor",
        "awarding_body_eqa",
        "welfare_officer",
        "hr_officer",
        "office_admin",
        "secretary",
        "security_officer",
      ],
      application_stage: [
        "lead",
        "contacted",
        "qualified",
        "applied",
        "under_review",
        "conditional_offer",
        "unconditional_offer",
        "deposit_paid",
        "enrolled",
        "lost",
        "deferred",
      ],
      attendance_status: ["present", "absent", "late", "excused"],
      awarding_body: [
        "OTHM",
        "QUALIFI",
        "IAB",
        "INDEPENDENT_PREPARATION",
        "UNIPATHWAY_DRAFT",
      ],
      expense_category: [
        "cloud_hosting",
        "api_services",
        "development",
        "staff_salary",
        "staff_bonus",
        "marketing",
        "advertising",
        "utility",
        "rent",
        "internet",
        "phone",
        "fuel",
        "travel",
        "office_supplies",
        "software_licenses",
        "insurance",
        "legal",
        "accounting",
        "agent_commission",
        "maintenance",
        "equipment",
        "training",
        "subscriptions",
        "bank_charges",
        "taxes",
        "miscellaneous",
        "university_referral_income",
      ],
      expense_payment_method: [
        "cash",
        "bank_transfer",
        "credit_card",
        "debit_card",
        "cheque",
        "raast",
        "nayapay",
        "sadapay",
        "jazzcash",
        "easypaisa",
        "petty_cash",
        "other",
      ],
      invoice_status: ["paid", "partial", "overdue", "pending", "refunded"],
      invoice_type: ["tuition", "exam", "deposit", "commission"],
      payment_method: [
        "bank_transfer",
        "raast",
        "nayapay",
        "sadapay",
        "bank_alfalah",
        "stripe",
        "other",
      ],
      programme_status: ["active", "draft", "archived"],
      question_type: ["mcq", "true_false", "short_answer"],
      quiz_status: ["draft", "published", "archived"],
      tenant_plan: ["starter", "professional", "enterprise"],
      tenant_status: ["active", "suspended", "onboarding"],
    },
  },
} as const
