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
    PostgrestVersion: "14.1"
  }
  public: {
    Tables: {
      aao_activity_log: {
        Row: {
          aao_type: string
          action: string
          completed_at: string | null
          created_at: string
          description: string | null
          id: string
          metadata: Json | null
          started_at: string | null
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          aao_type: string
          action: string
          completed_at?: string | null
          created_at?: string
          description?: string | null
          id?: string
          metadata?: Json | null
          started_at?: string | null
          status?: string
          user_id: string
        }
        Update: {
          aao_type?: string
          action?: string
          completed_at?: string | null
          created_at?: string
          description?: string | null
          id?: string
          metadata?: Json | null
          started_at?: string | null
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      ab_test_variants: {
        Row: {
          clicks: number | null
          content: string | null
          conversion_rate: number | null
          conversions: number | null
          created_at: string
          id: string
          impressions: number | null
          is_winner: boolean | null
          name: string
          test_id: string
          traffic_split: number | null
        }
        ComputedFields: never
        Insert: {
          clicks?: number | null
          content?: string | null
          conversion_rate?: number | null
          conversions?: number | null
          created_at?: string
          id?: string
          impressions?: number | null
          is_winner?: boolean | null
          name: string
          test_id: string
          traffic_split?: number | null
        }
        Update: {
          clicks?: number | null
          content?: string | null
          conversion_rate?: number | null
          conversions?: number | null
          created_at?: string
          id?: string
          impressions?: number | null
          is_winner?: boolean | null
          name?: string
          test_id?: string
          traffic_split?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "ab_test_variants_test_id_fkey"
            columns: ["test_id"]
            isOneToOne: false
            referencedRelation: "ab_tests"
            referencedColumns: ["id"]
          },
        ]
      }
      ab_tests: {
        Row: {
          auto_optimize: boolean | null
          campaign_id: string | null
          confidence_level: number | null
          created_at: string
          id: string
          min_sample_size: number | null
          org_id: string | null
          status: string
          target_metric: string | null
          test_type: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          auto_optimize?: boolean | null
          campaign_id?: string | null
          confidence_level?: number | null
          created_at?: string
          id?: string
          min_sample_size?: number | null
          org_id?: string | null
          status?: string
          target_metric?: string | null
          test_type?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          auto_optimize?: boolean | null
          campaign_id?: string | null
          confidence_level?: number | null
          created_at?: string
          id?: string
          min_sample_size?: number | null
          org_id?: string | null
          status?: string
          target_metric?: string | null
          test_type?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ab_tests_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "unified_campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ab_tests_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      account_lifecycle_events: {
        Row: {
          action: string
          actor_user_id: string
          created_at: string
          id: string
          metadata: Json | null
          org_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_user_id: string
          created_at?: string
          id?: string
          metadata?: Json | null
          org_id: string
        }
        Update: {
          action?: string
          actor_user_id?: string
          created_at?: string
          id?: string
          metadata?: Json | null
          org_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "account_lifecycle_events_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      admin_audit_log: {
        Row: {
          action: string
          admin_id: string
          created_at: string
          details: Json | null
          id: string
          target_id: string | null
          target_type: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          admin_id: string
          created_at?: string
          details?: Json | null
          id?: string
          target_id?: string | null
          target_type?: string | null
        }
        Update: {
          action?: string
          admin_id?: string
          created_at?: string
          details?: Json | null
          id?: string
          target_id?: string | null
          target_type?: string | null
        }
        Relationships: []
      }
      analytics_data: {
        Row: {
          comments: number | null
          created_at: string
          date: string
          engagement_rate: number | null
          followers: number | null
          id: string
          influencer_id: string | null
          likes: number | null
          shares: number | null
          user_id: string
          views: number | null
        }
        ComputedFields: never
        Insert: {
          comments?: number | null
          created_at?: string
          date?: string
          engagement_rate?: number | null
          followers?: number | null
          id?: string
          influencer_id?: string | null
          likes?: number | null
          shares?: number | null
          user_id: string
          views?: number | null
        }
        Update: {
          comments?: number | null
          created_at?: string
          date?: string
          engagement_rate?: number | null
          followers?: number | null
          id?: string
          influencer_id?: string | null
          likes?: number | null
          shares?: number | null
          user_id?: string
          views?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "analytics_data_influencer_id_fkey"
            columns: ["influencer_id"]
            isOneToOne: false
            referencedRelation: "influencers"
            referencedColumns: ["id"]
          },
        ]
      }
      analytics_events: {
        Row: {
          campaign_id: string | null
          created_at: string
          event_type: string
          id: string
          metadata: Json | null
          platform: string | null
          recorded_at: string | null
          source: string | null
          user_id: string
          value: number | null
        }
        ComputedFields: never
        Insert: {
          campaign_id?: string | null
          created_at?: string
          event_type: string
          id?: string
          metadata?: Json | null
          platform?: string | null
          recorded_at?: string | null
          source?: string | null
          user_id: string
          value?: number | null
        }
        Update: {
          campaign_id?: string | null
          created_at?: string
          event_type?: string
          id?: string
          metadata?: Json | null
          platform?: string | null
          recorded_at?: string | null
          source?: string | null
          user_id?: string
          value?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "analytics_events_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "unified_campaigns"
            referencedColumns: ["id"]
          },
        ]
      }
      asset_library: {
        Row: {
          brand_id: string | null
          created_at: string
          id: string
          media_object_id: string | null
          metadata: Json | null
          model: string | null
          org_id: string | null
          parent_id: string | null
          prompt: string | null
          review_note: string | null
          review_status: string
          reviewed_at: string | null
          reviewed_by: string | null
          source_key: string | null
          tags: string[] | null
          type: string
          updated_at: string
          url: string | null
          user_id: string
          version: number | null
          workflow_id: string | null
        }
        ComputedFields: never
        Insert: {
          brand_id?: string | null
          created_at?: string
          id?: string
          media_object_id?: string | null
          metadata?: Json | null
          model?: string | null
          org_id?: string | null
          parent_id?: string | null
          prompt?: string | null
          review_note?: string | null
          review_status?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          source_key?: string | null
          tags?: string[] | null
          type?: string
          updated_at?: string
          url?: string | null
          user_id: string
          version?: number | null
          workflow_id?: string | null
        }
        Update: {
          brand_id?: string | null
          created_at?: string
          id?: string
          media_object_id?: string | null
          metadata?: Json | null
          model?: string | null
          org_id?: string | null
          parent_id?: string | null
          prompt?: string | null
          review_note?: string | null
          review_status?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          source_key?: string | null
          tags?: string[] | null
          type?: string
          updated_at?: string
          url?: string | null
          user_id?: string
          version?: number | null
          workflow_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "asset_library_brand_id_fkey"
            columns: ["brand_id"]
            isOneToOne: false
            referencedRelation: "business_dna"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "asset_library_media_object_id_fkey"
            columns: ["media_object_id"]
            isOneToOne: false
            referencedRelation: "media_objects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "asset_library_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "asset_library_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "asset_library"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "asset_library_workflow_id_fkey"
            columns: ["workflow_id"]
            isOneToOne: false
            referencedRelation: "museflow_workflows"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "asset_library_workflow_id_fkey"
            columns: ["workflow_id"]
            isOneToOne: false
            referencedRelation: "workflow_pipeline"
            referencedColumns: ["workflow_id"]
          },
        ]
      }
      asset_versions: {
        Row: {
          asset_id: string
          created_at: string
          diff: Json | null
          edit_op: string | null
          id: string
          model: string | null
          prompt: string | null
          url: string | null
          version: number
        }
        ComputedFields: never
        Insert: {
          asset_id: string
          created_at?: string
          diff?: Json | null
          edit_op?: string | null
          id?: string
          model?: string | null
          prompt?: string | null
          url?: string | null
          version?: number
        }
        Update: {
          asset_id?: string
          created_at?: string
          diff?: Json | null
          edit_op?: string | null
          id?: string
          model?: string | null
          prompt?: string | null
          url?: string | null
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "asset_versions_asset_id_fkey"
            columns: ["asset_id"]
            isOneToOne: false
            referencedRelation: "asset_library"
            referencedColumns: ["id"]
          },
        ]
      }
      auto_insights: {
        Row: {
          confidence: number | null
          created_at: string
          description: string | null
          id: string
          insight_type: string
          org_id: string | null
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          confidence?: number | null
          created_at?: string
          description?: string | null
          id?: string
          insight_type: string
          org_id?: string | null
          title: string
          user_id: string
        }
        Update: {
          confidence?: number | null
          created_at?: string
          description?: string | null
          id?: string
          insight_type?: string
          org_id?: string | null
          title?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "auto_insights_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      business_dna: {
        Row: {
          brand_name: string | null
          brand_tone: string | null
          category: string | null
          claims_proof: Json | null
          created_at: string
          differentiators: Json | null
          forbidden_phrases: string[] | null
          icp_personas: Json | null
          id: string
          is_active: boolean
          key_outcomes: Json | null
          org_id: string | null
          product_name: string | null
          repurposing_voice_samples: string
          status: string
          tagline: string | null
          updated_at: string
          user_id: string
          voice_rules: Json | null
          website_url: string | null
        }
        ComputedFields: never
        Insert: {
          brand_name?: string | null
          brand_tone?: string | null
          category?: string | null
          claims_proof?: Json | null
          created_at?: string
          differentiators?: Json | null
          forbidden_phrases?: string[] | null
          icp_personas?: Json | null
          id?: string
          is_active?: boolean
          key_outcomes?: Json | null
          org_id?: string | null
          product_name?: string | null
          repurposing_voice_samples?: string
          status?: string
          tagline?: string | null
          updated_at?: string
          user_id: string
          voice_rules?: Json | null
          website_url?: string | null
        }
        Update: {
          brand_name?: string | null
          brand_tone?: string | null
          category?: string | null
          claims_proof?: Json | null
          created_at?: string
          differentiators?: Json | null
          forbidden_phrases?: string[] | null
          icp_personas?: Json | null
          id?: string
          is_active?: boolean
          key_outcomes?: Json | null
          org_id?: string | null
          product_name?: string | null
          repurposing_voice_samples?: string
          status?: string
          tagline?: string | null
          updated_at?: string
          user_id?: string
          voice_rules?: Json | null
          website_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "business_dna_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      campaign_assets: {
        Row: {
          asset_type: string
          campaign_id: string
          content: string | null
          created_at: string
          id: string
          platform: string | null
          status: string
          utm_tracking: Json | null
        }
        ComputedFields: never
        Insert: {
          asset_type: string
          campaign_id: string
          content?: string | null
          created_at?: string
          id?: string
          platform?: string | null
          status?: string
          utm_tracking?: Json | null
        }
        Update: {
          asset_type?: string
          campaign_id?: string
          content?: string | null
          created_at?: string
          id?: string
          platform?: string | null
          status?: string
          utm_tracking?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "campaign_assets_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "unified_campaigns"
            referencedColumns: ["id"]
          },
        ]
      }
      campaign_scenes: {
        Row: {
          campaign_id: string
          caption: string | null
          created_at: string
          id: string
          image_url: string | null
          media_object_id: string | null
          prompt: string | null
          scene_number: number
          scheduled_for: string | null
        }
        ComputedFields: never
        Insert: {
          campaign_id: string
          caption?: string | null
          created_at?: string
          id?: string
          image_url?: string | null
          media_object_id?: string | null
          prompt?: string | null
          scene_number?: number
          scheduled_for?: string | null
        }
        Update: {
          campaign_id?: string
          caption?: string | null
          created_at?: string
          id?: string
          image_url?: string | null
          media_object_id?: string | null
          prompt?: string | null
          scene_number?: number
          scheduled_for?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "campaign_scenes_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "campaign_scenes_media_object_id_fkey"
            columns: ["media_object_id"]
            isOneToOne: false
            referencedRelation: "media_objects"
            referencedColumns: ["id"]
          },
        ]
      }
      campaigns: {
        Row: {
          created_at: string
          id: string
          influencer_id: string | null
          status: string
          title: string | null
          total_scenes: number | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          influencer_id?: string | null
          status?: string
          title?: string | null
          total_scenes?: number | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          influencer_id?: string | null
          status?: string
          title?: string | null
          total_scenes?: number | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "campaigns_influencer_id_fkey"
            columns: ["influencer_id"]
            isOneToOne: false
            referencedRelation: "influencers"
            referencedColumns: ["id"]
          },
        ]
      }
      client_workspaces: {
        Row: {
          access_token: string | null
          client_name: string
          created_at: string
          id: string
          org_id: string
        }
        ComputedFields: never
        Insert: {
          access_token?: string | null
          client_name: string
          created_at?: string
          id?: string
          org_id: string
        }
        Update: {
          access_token?: string | null
          client_name?: string
          created_at?: string
          id?: string
          org_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_workspaces_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      collaborators: {
        Row: {
          created_at: string
          email: string
          id: string
          influencer_id: string
          invite_token: string | null
          role: string
          status: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          influencer_id: string
          invite_token?: string | null
          role?: string
          status?: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          influencer_id?: string
          invite_token?: string | null
          role?: string
          status?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "collaborators_influencer_id_fkey"
            columns: ["influencer_id"]
            isOneToOne: false
            referencedRelation: "influencers"
            referencedColumns: ["id"]
          },
        ]
      }
      content_ai_controls: {
        Row: {
          pause_reason: string | null
          tenant_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          pause_reason?: string | null
          tenant_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          pause_reason?: string | null
          tenant_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      content_audit_logs: {
        Row: {
          action: string
          created_at: string
          details: NonNullable<Json>
          id: string
          resource_id: string | null
          tenant_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          created_at?: string
          details?: NonNullable<Json>
          id?: string
          resource_id?: string | null
          tenant_id: string
          user_id: string
        }
        Update: {
          action?: string
          created_at?: string
          details?: NonNullable<Json>
          id?: string
          resource_id?: string | null
          tenant_id?: string
          user_id?: string
        }
        Relationships: []
      }
      content_operations: {
        Row: {
          action: string
          attempts: number
          campaign_id: string | null
          created_at: string
          credits: number
          error: string | null
          id: string
          item_key: string
          lease_until: string
          paid_calls: number
          project_id: string | null
          refunded: boolean
          result: Json | null
          status: string
          tenant_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          attempts?: number
          campaign_id?: string | null
          created_at?: string
          credits: number
          error?: string | null
          id: string
          item_key: string
          lease_until?: string
          paid_calls?: number
          project_id?: string | null
          refunded?: boolean
          result?: Json | null
          status?: string
          tenant_id: string
          user_id: string
        }
        Update: {
          action?: string
          attempts?: number
          campaign_id?: string | null
          created_at?: string
          credits?: number
          error?: string | null
          id?: string
          item_key?: string
          lease_until?: string
          paid_calls?: number
          project_id?: string | null
          refunded?: boolean
          result?: Json | null
          status?: string
          tenant_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "content_operations_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "unified_campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_operations_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "content_projects"
            referencedColumns: ["id"]
          },
        ]
      }
      content_projects: {
        Row: {
          brand_id: string | null
          created_at: string
          duration: number
          embedding: number[] | null
          id: string
          outputs: NonNullable<Json>
          pause_reason: string | null
          recording_tracks: NonNullable<Json>
          source_asset_id: string | null
          source_path: string
          tenant_id: string
          title: string
          transcript: NonNullable<Json>
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          brand_id?: string | null
          created_at?: string
          duration: number
          embedding?: number[] | null
          id?: string
          outputs?: NonNullable<Json>
          pause_reason?: string | null
          recording_tracks?: NonNullable<Json>
          source_asset_id?: string | null
          source_path: string
          tenant_id: string
          title: string
          transcript?: NonNullable<Json>
          updated_at?: string
          user_id: string
        }
        Update: {
          brand_id?: string | null
          created_at?: string
          duration?: number
          embedding?: number[] | null
          id?: string
          outputs?: NonNullable<Json>
          pause_reason?: string | null
          recording_tracks?: NonNullable<Json>
          source_asset_id?: string | null
          source_path?: string
          tenant_id?: string
          title?: string
          transcript?: NonNullable<Json>
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "content_projects_brand_id_fkey"
            columns: ["brand_id"]
            isOneToOne: false
            referencedRelation: "business_dna"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_projects_source_asset_id_fkey"
            columns: ["source_asset_id"]
            isOneToOne: false
            referencedRelation: "asset_library"
            referencedColumns: ["id"]
          },
        ]
      }
      content_templates: {
        Row: {
          category: string | null
          character_weight: number | null
          created_at: string
          description: string | null
          id: string
          is_custom: boolean | null
          name: string
          prompt_template: string | null
          style_preset: string | null
          usage_count: number | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          character_weight?: number | null
          created_at?: string
          description?: string | null
          id?: string
          is_custom?: boolean | null
          name: string
          prompt_template?: string | null
          style_preset?: string | null
          usage_count?: number | null
          user_id?: string | null
        }
        Update: {
          category?: string | null
          character_weight?: number | null
          created_at?: string
          description?: string | null
          id?: string
          is_custom?: boolean | null
          name?: string
          prompt_template?: string | null
          style_preset?: string | null
          usage_count?: number | null
          user_id?: string | null
        }
        Relationships: []
      }
      credit_ledger: {
        Row: {
          admin_id: string | null
          balance_after: number | null
          created_at: string
          credit_amount: number | null
          debit: number | null
          delta: number
          id: string
          idempotency_key: string | null
          note: string | null
          reason: string
          reference_id: string | null
          reference_type: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          admin_id?: string | null
          balance_after?: number | null
          created_at?: string
          credit_amount?: number | null
          debit?: number | null
          delta: number
          id?: string
          idempotency_key?: string | null
          note?: string | null
          reason: string
          reference_id?: string | null
          reference_type?: string | null
          user_id: string
        }
        Update: {
          admin_id?: string | null
          balance_after?: number | null
          created_at?: string
          credit_amount?: number | null
          debit?: number | null
          delta?: number
          id?: string
          idempotency_key?: string | null
          note?: string | null
          reason?: string
          reference_id?: string | null
          reference_type?: string | null
          user_id?: string
        }
        Relationships: []
      }
      crm_deliveries: {
        Row: {
          attempts: number
          created_at: string
          error: string | null
          external_id: string | null
          id: string
          lead_id: string
          next_attempt_at: string
          provider: string
          sent_at: string | null
          status: string
          tenant_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          created_at?: string
          error?: string | null
          external_id?: string | null
          id?: string
          lead_id: string
          next_attempt_at?: string
          provider?: string
          sent_at?: string | null
          status?: string
          tenant_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          attempts?: number
          created_at?: string
          error?: string | null
          external_id?: string | null
          id?: string
          lead_id?: string
          next_attempt_at?: string
          provider?: string
          sent_at?: string | null
          status?: string
          tenant_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "crm_deliveries_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
        ]
      }
      custom_email_templates: {
        Row: {
          created_at: string
          html_content: string | null
          id: string
          org_id: string
          subject: string | null
          template_type: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          html_content?: string | null
          id?: string
          org_id: string
          subject?: string | null
          template_type: string
        }
        Update: {
          created_at?: string
          html_content?: string | null
          id?: string
          org_id?: string
          subject?: string | null
          template_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "custom_email_templates_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      customer_reviews: {
        Row: {
          approved: boolean
          approved_at: string | null
          approved_by: string | null
          company: string | null
          created_at: string
          id: string
          ip_hash: string | null
          name: string
          rating: number
          review_text: string
          role: string | null
          updated_at: string
          user_agent: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          approved?: boolean
          approved_at?: string | null
          approved_by?: string | null
          company?: string | null
          created_at?: string
          id?: string
          ip_hash?: string | null
          name: string
          rating: number
          review_text: string
          role?: string | null
          updated_at?: string
          user_agent?: string | null
          user_id?: string | null
        }
        Update: {
          approved?: boolean
          approved_at?: string | null
          approved_by?: string | null
          company?: string | null
          created_at?: string
          id?: string
          ip_hash?: string | null
          name?: string
          rating?: number
          review_text?: string
          role?: string | null
          updated_at?: string
          user_agent?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      deletion_jobs: {
        Row: {
          completed_at: string | null
          created_at: string
          id: string
          last_error: string | null
          org_id: string
          scheduled_for: string
          status: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          created_at?: string
          id?: string
          last_error?: string | null
          org_id: string
          scheduled_for: string
          status?: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          id?: string
          last_error?: string | null
          org_id?: string
          scheduled_for?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "deletion_jobs_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      edit_sessions: {
        Row: {
          asset_id: string
          created_at: string
          id: string
          messages: Json | null
          status: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          asset_id: string
          created_at?: string
          id?: string
          messages?: Json | null
          status?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          asset_id?: string
          created_at?: string
          id?: string
          messages?: Json | null
          status?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "edit_sessions_asset_id_fkey"
            columns: ["asset_id"]
            isOneToOne: false
            referencedRelation: "asset_library"
            referencedColumns: ["id"]
          },
        ]
      }
      email_sequence_steps: {
        Row: {
          body: string | null
          clicked: number | null
          created_at: string
          delay_days: number | null
          id: string
          opened: number | null
          sent: number | null
          sequence_id: string
          step_number: number
          subject: string | null
        }
        ComputedFields: never
        Insert: {
          body?: string | null
          clicked?: number | null
          created_at?: string
          delay_days?: number | null
          id?: string
          opened?: number | null
          sent?: number | null
          sequence_id: string
          step_number?: number
          subject?: string | null
        }
        Update: {
          body?: string | null
          clicked?: number | null
          created_at?: string
          delay_days?: number | null
          id?: string
          opened?: number | null
          sent?: number | null
          sequence_id?: string
          step_number?: number
          subject?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "email_sequence_steps_sequence_id_fkey"
            columns: ["sequence_id"]
            isOneToOne: false
            referencedRelation: "email_sequences"
            referencedColumns: ["id"]
          },
        ]
      }
      email_sequences: {
        Row: {
          campaign_id: string | null
          created_at: string
          id: string
          is_active: boolean | null
          name: string | null
          sequence_type: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          campaign_id?: string | null
          created_at?: string
          id?: string
          is_active?: boolean | null
          name?: string | null
          sequence_type?: string | null
          user_id: string
        }
        Update: {
          campaign_id?: string | null
          created_at?: string
          id?: string
          is_active?: boolean | null
          name?: string | null
          sequence_type?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "email_sequences_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "unified_campaigns"
            referencedColumns: ["id"]
          },
        ]
      }
      feature_flags: {
        Row: {
          created_at: string
          description: string | null
          id: string
          is_enabled: boolean
          name: string
          rules: Json | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          is_enabled?: boolean
          name: string
          rules?: Json | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          is_enabled?: boolean
          name?: string
          rules?: Json | null
          updated_at?: string
        }
        Relationships: []
      }
      gdpr_requests: {
        Row: {
          admin_id: string | null
          completed_at: string | null
          created_at: string
          id: string
          notes: string | null
          processed_at: string | null
          request_type: string
          result_url: string | null
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          admin_id?: string | null
          completed_at?: string | null
          created_at?: string
          id?: string
          notes?: string | null
          processed_at?: string | null
          request_type: string
          result_url?: string | null
          status?: string
          user_id: string
        }
        Update: {
          admin_id?: string | null
          completed_at?: string | null
          created_at?: string
          id?: string
          notes?: string | null
          processed_at?: string | null
          request_type?: string
          result_url?: string | null
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      inbound_leads: {
        Row: {
          company: string | null
          created_at: string
          email: string
          id: string
          ip_hash: string | null
          lead_type: string
          message: string
          name: string
          source_path: string | null
          user_agent: string | null
          user_id: string | null
          utm_campaign: string | null
          utm_content: string | null
          utm_medium: string | null
          utm_source: string | null
          utm_term: string | null
        }
        ComputedFields: never
        Insert: {
          company?: string | null
          created_at?: string
          email: string
          id?: string
          ip_hash?: string | null
          lead_type: string
          message: string
          name: string
          source_path?: string | null
          user_agent?: string | null
          user_id?: string | null
          utm_campaign?: string | null
          utm_content?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          utm_term?: string | null
        }
        Update: {
          company?: string | null
          created_at?: string
          email?: string
          id?: string
          ip_hash?: string | null
          lead_type?: string
          message?: string
          name?: string
          source_path?: string | null
          user_agent?: string | null
          user_id?: string | null
          utm_campaign?: string | null
          utm_content?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          utm_term?: string | null
        }
        Relationships: []
      }
      influencer_content: {
        Row: {
          content_type: string | null
          created_at: string
          id: string
          image_url: string | null
          influencer_id: string
          media_object_id: string | null
          metadata: Json | null
          prompt: string | null
        }
        ComputedFields: never
        Insert: {
          content_type?: string | null
          created_at?: string
          id?: string
          image_url?: string | null
          influencer_id: string
          media_object_id?: string | null
          metadata?: Json | null
          prompt?: string | null
        }
        Update: {
          content_type?: string | null
          created_at?: string
          id?: string
          image_url?: string | null
          influencer_id?: string
          media_object_id?: string | null
          metadata?: Json | null
          prompt?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "influencer_content_influencer_id_fkey"
            columns: ["influencer_id"]
            isOneToOne: false
            referencedRelation: "influencers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "influencer_content_media_object_id_fkey"
            columns: ["media_object_id"]
            isOneToOne: false
            referencedRelation: "media_objects"
            referencedColumns: ["id"]
          },
        ]
      }
      influencer_personas: {
        Row: {
          created_at: string
          cta_patterns: string[] | null
          hook_patterns: string[] | null
          id: string
          influencer_id: string
          persona_type: string
          style_guide: string | null
          vocabulary: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          cta_patterns?: string[] | null
          hook_patterns?: string[] | null
          id?: string
          influencer_id: string
          persona_type?: string
          style_guide?: string | null
          vocabulary?: string | null
        }
        Update: {
          created_at?: string
          cta_patterns?: string[] | null
          hook_patterns?: string[] | null
          id?: string
          influencer_id?: string
          persona_type?: string
          style_guide?: string | null
          vocabulary?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "influencer_personas_influencer_id_fkey"
            columns: ["influencer_id"]
            isOneToOne: false
            referencedRelation: "influencers"
            referencedColumns: ["id"]
          },
        ]
      }
      influencer_settings: {
        Row: {
          camera_angle: string | null
          camera_framing: string | null
          character_weight: number | null
          created_at: string
          default_style: string | null
          id: string
          influencer_id: string
          keep_face: boolean | null
          keep_hair: boolean | null
          keep_outfit: boolean | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          camera_angle?: string | null
          camera_framing?: string | null
          character_weight?: number | null
          created_at?: string
          default_style?: string | null
          id?: string
          influencer_id: string
          keep_face?: boolean | null
          keep_hair?: boolean | null
          keep_outfit?: boolean | null
          updated_at?: string
        }
        Update: {
          camera_angle?: string | null
          camera_framing?: string | null
          character_weight?: number | null
          created_at?: string
          default_style?: string | null
          id?: string
          influencer_id?: string
          keep_face?: boolean | null
          keep_hair?: boolean | null
          keep_outfit?: boolean | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "influencer_settings_influencer_id_fkey"
            columns: ["influencer_id"]
            isOneToOne: true
            referencedRelation: "influencers"
            referencedColumns: ["id"]
          },
        ]
      }
      influencers: {
        Row: {
          age: number | null
          avatar_media_object_id: string | null
          avatar_url: string | null
          bio: string | null
          brand_id: string | null
          character_weight: number | null
          created_at: string
          id: string
          keep_outfit: boolean
          model_registry_id: string | null
          name: string
          org_id: string | null
          persona_type: string | null
          personality: string | null
          stats: Json | null
          status: string
          tags: string[] | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          age?: number | null
          avatar_media_object_id?: string | null
          avatar_url?: string | null
          bio?: string | null
          brand_id?: string | null
          character_weight?: number | null
          created_at?: string
          id?: string
          keep_outfit?: boolean
          model_registry_id?: string | null
          name: string
          org_id?: string | null
          persona_type?: string | null
          personality?: string | null
          stats?: Json | null
          status?: string
          tags?: string[] | null
          updated_at?: string
          user_id: string
        }
        Update: {
          age?: number | null
          avatar_media_object_id?: string | null
          avatar_url?: string | null
          bio?: string | null
          brand_id?: string | null
          character_weight?: number | null
          created_at?: string
          id?: string
          keep_outfit?: boolean
          model_registry_id?: string | null
          name?: string
          org_id?: string | null
          persona_type?: string | null
          personality?: string | null
          stats?: Json | null
          status?: string
          tags?: string[] | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "influencers_avatar_media_object_id_fkey"
            columns: ["avatar_media_object_id"]
            isOneToOne: false
            referencedRelation: "media_objects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "influencers_brand_id_fkey"
            columns: ["brand_id"]
            isOneToOne: false
            referencedRelation: "business_dna"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "influencers_model_registry_id_fkey"
            columns: ["model_registry_id"]
            isOneToOne: false
            referencedRelation: "model_registry"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "influencers_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      kah_manual_pages: {
        Row: {
          body_md: string
          category: string
          created_at: string
          id: string
          is_published: boolean
          sector_slug: string | null
          slug: string
          sort_order: number
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          body_md: string
          category?: string
          created_at?: string
          id?: string
          is_published?: boolean
          sector_slug?: string | null
          slug: string
          sort_order?: number
          title: string
          updated_at?: string
        }
        Update: {
          body_md?: string
          category?: string
          created_at?: string
          id?: string
          is_published?: boolean
          sector_slug?: string | null
          slug?: string
          sort_order?: number
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      kah_messages: {
        Row: {
          content: string
          created_at: string
          id: string
          meta: Json | null
          role: string
          session_id: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          id?: string
          meta?: Json | null
          role?: string
          session_id?: string | null
          user_id?: string | null
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          meta?: Json | null
          role?: string
          session_id?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      kah_qa_corpus: {
        Row: {
          answer: string
          category: string | null
          created_at: string
          id: string
          question_pattern: string
        }
        ComputedFields: never
        Insert: {
          answer: string
          category?: string | null
          created_at?: string
          id?: string
          question_pattern: string
        }
        Update: {
          answer?: string
          category?: string | null
          created_at?: string
          id?: string
          question_pattern?: string
        }
        Relationships: []
      }
      landing_pages: {
        Row: {
          campaign_id: string | null
          content: Json | null
          conversions: number | null
          created_at: string
          headline: string | null
          id: string
          is_published: boolean
          slug: string | null
          user_id: string
          views: number | null
        }
        ComputedFields: never
        Insert: {
          campaign_id?: string | null
          content?: Json | null
          conversions?: number | null
          created_at?: string
          headline?: string | null
          id?: string
          is_published?: boolean
          slug?: string | null
          user_id: string
          views?: number | null
        }
        Update: {
          campaign_id?: string | null
          content?: Json | null
          conversions?: number | null
          created_at?: string
          headline?: string | null
          id?: string
          is_published?: boolean
          slug?: string | null
          user_id?: string
          views?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "landing_pages_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "unified_campaigns"
            referencedColumns: ["id"]
          },
        ]
      }
      leads: {
        Row: {
          brand_id: string | null
          campaign_id: string | null
          company: string | null
          consented_at: string | null
          created_at: string
          email: string | null
          form_answers: NonNullable<Json>
          id: string
          landing_page_id: string | null
          name: string | null
          notes: string | null
          org_id: string | null
          phone: string | null
          qualification_gaps: string[]
          qualified_at: string | null
          role: string | null
          source: string | null
          stage: string
          updated_at: string
          user_id: string
          utm_campaign: string | null
          utm_content: string | null
          utm_medium: string | null
          utm_source: string | null
        }
        ComputedFields: never
        Insert: {
          brand_id?: string | null
          campaign_id?: string | null
          company?: string | null
          consented_at?: string | null
          created_at?: string
          email?: string | null
          form_answers?: NonNullable<Json>
          id?: string
          landing_page_id?: string | null
          name?: string | null
          notes?: string | null
          org_id?: string | null
          phone?: string | null
          qualification_gaps?: string[]
          qualified_at?: string | null
          role?: string | null
          source?: string | null
          stage?: string
          updated_at?: string
          user_id: string
          utm_campaign?: string | null
          utm_content?: string | null
          utm_medium?: string | null
          utm_source?: string | null
        }
        Update: {
          brand_id?: string | null
          campaign_id?: string | null
          company?: string | null
          consented_at?: string | null
          created_at?: string
          email?: string | null
          form_answers?: NonNullable<Json>
          id?: string
          landing_page_id?: string | null
          name?: string | null
          notes?: string | null
          org_id?: string | null
          phone?: string | null
          qualification_gaps?: string[]
          qualified_at?: string | null
          role?: string | null
          source?: string | null
          stage?: string
          updated_at?: string
          user_id?: string
          utm_campaign?: string | null
          utm_content?: string | null
          utm_medium?: string | null
          utm_source?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "leads_brand_id_fkey"
            columns: ["brand_id"]
            isOneToOne: false
            referencedRelation: "business_dna"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leads_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "unified_campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leads_landing_page_id_fkey"
            columns: ["landing_page_id"]
            isOneToOne: false
            referencedRelation: "landing_pages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leads_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      media_objects: {
        Row: {
          brand_id: string | null
          bucket: string
          content_tags: Json | null
          created_at: string
          created_by: string | null
          deleted_at: string | null
          duration_ms: number | null
          height: number | null
          id: string
          is_deleted: boolean
          mime_type: string
          object_key: string
          org_id: string | null
          sha256: string | null
          size_bytes: number
          type: string
          updated_at: string
          user_id: string
          width: number | null
        }
        ComputedFields: never
        Insert: {
          brand_id?: string | null
          bucket: string
          content_tags?: Json | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          duration_ms?: number | null
          height?: number | null
          id?: string
          is_deleted?: boolean
          mime_type?: string
          object_key: string
          org_id?: string | null
          sha256?: string | null
          size_bytes?: number
          type?: string
          updated_at?: string
          user_id: string
          width?: number | null
        }
        Update: {
          brand_id?: string | null
          bucket?: string
          content_tags?: Json | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          duration_ms?: number | null
          height?: number | null
          id?: string
          is_deleted?: boolean
          mime_type?: string
          object_key?: string
          org_id?: string | null
          sha256?: string | null
          size_bytes?: number
          type?: string
          updated_at?: string
          user_id?: string
          width?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "media_objects_brand_id_fkey"
            columns: ["brand_id"]
            isOneToOne: false
            referencedRelation: "business_dna"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "media_objects_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      memberships: {
        Row: {
          created_at: string
          id: string
          organization_id: string
          role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          organization_id: string
          role?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          organization_id?: string
          role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "memberships_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      model_registry: {
        Row: {
          brand_id: string | null
          created_at: string
          id: string
          metadata: Json | null
          name: string
          org_id: string | null
          provider: string
          provider_model_id: string
          status: string
          type: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          brand_id?: string | null
          created_at?: string
          id?: string
          metadata?: Json | null
          name: string
          org_id?: string | null
          provider?: string
          provider_model_id?: string
          status?: string
          type?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          brand_id?: string | null
          created_at?: string
          id?: string
          metadata?: Json | null
          name?: string
          org_id?: string | null
          provider?: string
          provider_model_id?: string
          status?: string
          type?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "model_registry_brand_id_fkey"
            columns: ["brand_id"]
            isOneToOne: false
            referencedRelation: "business_dna"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "model_registry_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      museflow_workflows: {
        Row: {
          aspect_ratio: string
          brand_id: string | null
          created_at: string
          definition: NonNullable<Json>
          exported_at: string | null
          id: string
          org_id: string | null
          result_summary: NonNullable<Json>
          returned_at: string | null
          scene_count: number
          script_id: string | null
          status: string
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          aspect_ratio?: string
          brand_id?: string | null
          created_at?: string
          definition: NonNullable<Json>
          exported_at?: string | null
          id?: string
          org_id?: string | null
          result_summary?: NonNullable<Json>
          returned_at?: string | null
          scene_count: number
          script_id?: string | null
          status?: string
          title: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          aspect_ratio?: string
          brand_id?: string | null
          created_at?: string
          definition?: NonNullable<Json>
          exported_at?: string | null
          id?: string
          org_id?: string | null
          result_summary?: NonNullable<Json>
          returned_at?: string | null
          scene_count?: number
          script_id?: string | null
          status?: string
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "museflow_workflows_brand_id_fkey"
            columns: ["brand_id"]
            isOneToOne: false
            referencedRelation: "business_dna"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "museflow_workflows_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "museflow_workflows_script_id_fkey"
            columns: ["script_id"]
            isOneToOne: false
            referencedRelation: "video_scripts"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          created_at: string
          id: string
          is_read: boolean
          message: string | null
          title: string
          type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_read?: boolean
          message?: string | null
          title: string
          type: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          is_read?: boolean
          message?: string | null
          title?: string
          type?: string
          user_id?: string
        }
        Relationships: []
      }
      operator_call_logs: {
        Row: {
          call_sid: string | null
          caller_name: string | null
          caller_number: string | null
          channel: string
          deployment_id: string
          direction: string
          disposition: string | null
          duration_seconds: number | null
          ended_at: string | null
          id: string
          in_service_area: boolean | null
          insurance_claim: boolean | null
          is_emergency: boolean | null
          lead_type: string | null
          metadata: NonNullable<Json>
          qualification_score: number | null
          recording_url: string | null
          started_at: string
          summary: string | null
          transcript: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          call_sid?: string | null
          caller_name?: string | null
          caller_number?: string | null
          channel?: string
          deployment_id: string
          direction?: string
          disposition?: string | null
          duration_seconds?: number | null
          ended_at?: string | null
          id?: string
          in_service_area?: boolean | null
          insurance_claim?: boolean | null
          is_emergency?: boolean | null
          lead_type?: string | null
          metadata?: NonNullable<Json>
          qualification_score?: number | null
          recording_url?: string | null
          started_at?: string
          summary?: string | null
          transcript?: string | null
          user_id: string
        }
        Update: {
          call_sid?: string | null
          caller_name?: string | null
          caller_number?: string | null
          channel?: string
          deployment_id?: string
          direction?: string
          disposition?: string | null
          duration_seconds?: number | null
          ended_at?: string | null
          id?: string
          in_service_area?: boolean | null
          insurance_claim?: boolean | null
          is_emergency?: boolean | null
          lead_type?: string | null
          metadata?: NonNullable<Json>
          qualification_score?: number | null
          recording_url?: string | null
          started_at?: string
          summary?: string | null
          transcript?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "operator_call_logs_deployment_id_fkey"
            columns: ["deployment_id"]
            isOneToOne: false
            referencedRelation: "operator_deployments"
            referencedColumns: ["id"]
          },
        ]
      }
      operator_deployments: {
        Row: {
          business_hours: NonNullable<Json>
          config: NonNullable<Json>
          created_at: string
          display_name: string
          id: string
          industry_slug: string
          language_primary: string
          language_secondary: string | null
          onboarding_progress: NonNullable<Json>
          operator_slug: string
          org_id: string
          phone_number: string | null
          routing_matrix: NonNullable<Json>
          service_area_center: string | null
          service_area_geojson: Json | null
          service_area_radius_miles: number | null
          service_area_zips: string[] | null
          status: string
          updated_at: string
          user_id: string
          voice_id: string | null
        }
        ComputedFields: never
        Insert: {
          business_hours?: NonNullable<Json>
          config?: NonNullable<Json>
          created_at?: string
          display_name: string
          id?: string
          industry_slug: string
          language_primary?: string
          language_secondary?: string | null
          onboarding_progress?: NonNullable<Json>
          operator_slug: string
          org_id: string
          phone_number?: string | null
          routing_matrix?: NonNullable<Json>
          service_area_center?: string | null
          service_area_geojson?: Json | null
          service_area_radius_miles?: number | null
          service_area_zips?: string[] | null
          status?: string
          updated_at?: string
          user_id: string
          voice_id?: string | null
        }
        Update: {
          business_hours?: NonNullable<Json>
          config?: NonNullable<Json>
          created_at?: string
          display_name?: string
          id?: string
          industry_slug?: string
          language_primary?: string
          language_secondary?: string | null
          onboarding_progress?: NonNullable<Json>
          operator_slug?: string
          org_id?: string
          phone_number?: string | null
          routing_matrix?: NonNullable<Json>
          service_area_center?: string | null
          service_area_geojson?: Json | null
          service_area_radius_miles?: number | null
          service_area_zips?: string[] | null
          status?: string
          updated_at?: string
          user_id?: string
          voice_id?: string | null
        }
        Relationships: []
      }
      operator_knowledge_docs: {
        Row: {
          answer: string | null
          category: string
          content: string | null
          created_at: string
          deployment_id: string
          doc_type: string
          file_name: string | null
          file_size: number | null
          file_url: string | null
          id: string
          media_object_id: string | null
          metadata: NonNullable<Json>
          mime_type: string | null
          priority: number
          question: string | null
          refresh_cadence: string | null
          source_url: string | null
          status: string
          storage_path: string | null
          tags: string[]
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          answer?: string | null
          category: string
          content?: string | null
          created_at?: string
          deployment_id: string
          doc_type?: string
          file_name?: string | null
          file_size?: number | null
          file_url?: string | null
          id?: string
          media_object_id?: string | null
          metadata?: NonNullable<Json>
          mime_type?: string | null
          priority?: number
          question?: string | null
          refresh_cadence?: string | null
          source_url?: string | null
          status?: string
          storage_path?: string | null
          tags?: string[]
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          answer?: string | null
          category?: string
          content?: string | null
          created_at?: string
          deployment_id?: string
          doc_type?: string
          file_name?: string | null
          file_size?: number | null
          file_url?: string | null
          id?: string
          media_object_id?: string | null
          metadata?: NonNullable<Json>
          mime_type?: string | null
          priority?: number
          question?: string | null
          refresh_cadence?: string | null
          source_url?: string | null
          status?: string
          storage_path?: string | null
          tags?: string[]
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "operator_knowledge_docs_deployment_id_fkey"
            columns: ["deployment_id"]
            isOneToOne: false
            referencedRelation: "operator_deployments"
            referencedColumns: ["id"]
          },
        ]
      }
      operator_kpi_daily: {
        Row: {
          after_hours_captured: number
          avg_handle_seconds: number
          calls_answered: number
          calls_booked: number
          calls_emergency: number
          calls_qualified: number
          calls_total: number
          calls_transferred: number
          csat_avg: number | null
          date: string
          deployment_id: string
          id: string
          missed_call_recovered: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          after_hours_captured?: number
          avg_handle_seconds?: number
          calls_answered?: number
          calls_booked?: number
          calls_emergency?: number
          calls_qualified?: number
          calls_total?: number
          calls_transferred?: number
          csat_avg?: number | null
          date: string
          deployment_id: string
          id?: string
          missed_call_recovered?: number
          updated_at?: string
        }
        Update: {
          after_hours_captured?: number
          avg_handle_seconds?: number
          calls_answered?: number
          calls_booked?: number
          calls_emergency?: number
          calls_qualified?: number
          calls_total?: number
          calls_transferred?: number
          csat_avg?: number | null
          date?: string
          deployment_id?: string
          id?: string
          missed_call_recovered?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "operator_kpi_daily_deployment_id_fkey"
            columns: ["deployment_id"]
            isOneToOne: false
            referencedRelation: "operator_deployments"
            referencedColumns: ["id"]
          },
        ]
      }
      operator_notification_rules: {
        Row: {
          channel: string
          cooldown_minutes: number
          created_at: string
          deployment_id: string
          id: string
          is_active: boolean
          target: string
          trigger: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          channel: string
          cooldown_minutes?: number
          created_at?: string
          deployment_id: string
          id?: string
          is_active?: boolean
          target: string
          trigger: string
          updated_at?: string
          user_id: string
        }
        Update: {
          channel?: string
          cooldown_minutes?: number
          created_at?: string
          deployment_id?: string
          id?: string
          is_active?: boolean
          target?: string
          trigger?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "operator_notification_rules_deployment_id_fkey"
            columns: ["deployment_id"]
            isOneToOne: false
            referencedRelation: "operator_deployments"
            referencedColumns: ["id"]
          },
        ]
      }
      operator_provider_health: {
        Row: {
          checked_at: string
          id: string
          latency_ms: number | null
          message: string | null
          provider: string
          status: string
        }
        ComputedFields: never
        Insert: {
          checked_at?: string
          id?: string
          latency_ms?: number | null
          message?: string | null
          provider: string
          status?: string
        }
        Update: {
          checked_at?: string
          id?: string
          latency_ms?: number | null
          message?: string | null
          provider?: string
          status?: string
        }
        Relationships: []
      }
      operator_secrets: {
        Row: {
          created_at: string
          deployment_id: string
          id: string
          key_name: string
          last_four: string | null
          provider: string
          updated_at: string
          user_id: string
          value_encrypted: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          deployment_id: string
          id?: string
          key_name: string
          last_four?: string | null
          provider: string
          updated_at?: string
          user_id: string
          value_encrypted: string
        }
        Update: {
          created_at?: string
          deployment_id?: string
          id?: string
          key_name?: string
          last_four?: string | null
          provider?: string
          updated_at?: string
          user_id?: string
          value_encrypted?: string
        }
        Relationships: [
          {
            foreignKeyName: "operator_secrets_deployment_id_fkey"
            columns: ["deployment_id"]
            isOneToOne: false
            referencedRelation: "operator_deployments"
            referencedColumns: ["id"]
          },
        ]
      }
      operator_subscriptions: {
        Row: {
          cancel_at_period_end: boolean
          created_at: string
          current_period_end: string | null
          deployment_id: string
          id: string
          org_id: string
          setup_fee_paid_at: string | null
          status: string
          stripe_checkout_session_id: string | null
          stripe_customer_id: string | null
          stripe_subscription_id: string | null
          tier: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cancel_at_period_end?: boolean
          created_at?: string
          current_period_end?: string | null
          deployment_id: string
          id?: string
          org_id: string
          setup_fee_paid_at?: string | null
          status?: string
          stripe_checkout_session_id?: string | null
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          tier: string
          updated_at?: string
          user_id: string
        }
        Update: {
          cancel_at_period_end?: boolean
          created_at?: string
          current_period_end?: string | null
          deployment_id?: string
          id?: string
          org_id?: string
          setup_fee_paid_at?: string | null
          status?: string
          stripe_checkout_session_id?: string | null
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          tier?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "operator_subscriptions_deployment_id_fkey"
            columns: ["deployment_id"]
            isOneToOne: true
            referencedRelation: "operator_deployments"
            referencedColumns: ["id"]
          },
        ]
      }
      operator_team_members: {
        Row: {
          created_at: string
          deployment_id: string
          id: string
          invite_token: string
          invited_email: string
          invited_phone: string | null
          member_user_id: string | null
          owner_id: string
          permissions: NonNullable<Json>
          role: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          deployment_id: string
          id?: string
          invite_token?: string
          invited_email: string
          invited_phone?: string | null
          member_user_id?: string | null
          owner_id: string
          permissions?: NonNullable<Json>
          role?: string
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          deployment_id?: string
          id?: string
          invite_token?: string
          invited_email?: string
          invited_phone?: string | null
          member_user_id?: string | null
          owner_id?: string
          permissions?: NonNullable<Json>
          role?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "operator_team_members_deployment_id_fkey"
            columns: ["deployment_id"]
            isOneToOne: false
            referencedRelation: "operator_deployments"
            referencedColumns: ["id"]
          },
        ]
      }
      operator_test_runs: {
        Row: {
          checks: NonNullable<Json>
          created_at: string
          deployment_id: string
          id: string
          notes: string | null
          prompt_fingerprint: string | null
          ran_at: string | null
          scenario_id: string
          scenario_label: string
          score: number | null
          source: string
          status: string
          tool_calls: NonNullable<Json>
          transcript: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          checks?: NonNullable<Json>
          created_at?: string
          deployment_id: string
          id?: string
          notes?: string | null
          prompt_fingerprint?: string | null
          ran_at?: string | null
          scenario_id: string
          scenario_label: string
          score?: number | null
          source?: string
          status?: string
          tool_calls?: NonNullable<Json>
          transcript?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          checks?: NonNullable<Json>
          created_at?: string
          deployment_id?: string
          id?: string
          notes?: string | null
          prompt_fingerprint?: string | null
          ran_at?: string | null
          scenario_id?: string
          scenario_label?: string
          score?: number | null
          source?: string
          status?: string
          tool_calls?: NonNullable<Json>
          transcript?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "operator_test_runs_deployment_id_fkey"
            columns: ["deployment_id"]
            isOneToOne: false
            referencedRelation: "operator_deployments"
            referencedColumns: ["id"]
          },
        ]
      }
      operator_tools: {
        Row: {
          config: NonNullable<Json>
          created_at: string
          deployment_id: string
          health_status: string
          id: string
          is_enabled: boolean
          last_checked_at: string | null
          provider: string
          secret_ref: string | null
          tool_name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          config?: NonNullable<Json>
          created_at?: string
          deployment_id: string
          health_status?: string
          id?: string
          is_enabled?: boolean
          last_checked_at?: string | null
          provider: string
          secret_ref?: string | null
          tool_name: string
          updated_at?: string
        }
        Update: {
          config?: NonNullable<Json>
          created_at?: string
          deployment_id?: string
          health_status?: string
          id?: string
          is_enabled?: boolean
          last_checked_at?: string | null
          provider?: string
          secret_ref?: string | null
          tool_name?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "operator_tools_deployment_id_fkey"
            columns: ["deployment_id"]
            isOneToOne: false
            referencedRelation: "operator_deployments"
            referencedColumns: ["id"]
          },
        ]
      }
      operator_webhooks: {
        Row: {
          created_at: string
          deployment_id: string
          events: string[]
          failure_count: number
          id: string
          is_active: boolean
          label: string
          last_fired_at: string | null
          last_status: number | null
          secret_token: string
          updated_at: string
          url: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          deployment_id: string
          events?: string[]
          failure_count?: number
          id?: string
          is_active?: boolean
          label: string
          last_fired_at?: string | null
          last_status?: number | null
          secret_token?: string
          updated_at?: string
          url: string
          user_id: string
        }
        Update: {
          created_at?: string
          deployment_id?: string
          events?: string[]
          failure_count?: number
          id?: string
          is_active?: boolean
          label?: string
          last_fired_at?: string | null
          last_status?: number | null
          secret_token?: string
          updated_at?: string
          url?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "operator_webhooks_deployment_id_fkey"
            columns: ["deployment_id"]
            isOneToOne: false
            referencedRelation: "operator_deployments"
            referencedColumns: ["id"]
          },
        ]
      }
      org_provider_keys: {
        Row: {
          created_at: string
          encrypted_secret_ref: string
          id: string
          is_active: boolean
          last_rotated_at: string | null
          org_id: string
          provider_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          encrypted_secret_ref: string
          id?: string
          is_active?: boolean
          last_rotated_at?: string | null
          org_id: string
          provider_id: string
        }
        Update: {
          created_at?: string
          encrypted_secret_ref?: string
          id?: string
          is_active?: boolean
          last_rotated_at?: string | null
          org_id?: string
          provider_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "org_provider_keys_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "org_provider_keys_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: false
            referencedRelation: "video_providers"
            referencedColumns: ["id"]
          },
        ]
      }
      organizations: {
        Row: {
          account_status: string
          active_brand_id: string | null
          address_line1: string | null
          assets_limit: number
          billing_status: string
          city: string | null
          company_email: string | null
          company_phone: string | null
          country: string | null
          created_at: string
          deleted_by_user_id: string | null
          favicon_url: string | null
          hard_delete_at: string | null
          id: string
          industry: string | null
          legal_name: string | null
          logo_url: string | null
          max_brands: number
          name: string
          owner_id: string
          paused_at: string | null
          paused_reason: string | null
          plan: string
          postal_code: string | null
          restored_at: string | null
          slug: string
          soft_deleted_at: string | null
          state: string | null
          updated_at: string
          website: string | null
        }
        ComputedFields: never
        Insert: {
          account_status?: string
          active_brand_id?: string | null
          address_line1?: string | null
          assets_limit?: number
          billing_status?: string
          city?: string | null
          company_email?: string | null
          company_phone?: string | null
          country?: string | null
          created_at?: string
          deleted_by_user_id?: string | null
          favicon_url?: string | null
          hard_delete_at?: string | null
          id?: string
          industry?: string | null
          legal_name?: string | null
          logo_url?: string | null
          max_brands?: number
          name: string
          owner_id: string
          paused_at?: string | null
          paused_reason?: string | null
          plan?: string
          postal_code?: string | null
          restored_at?: string | null
          slug: string
          soft_deleted_at?: string | null
          state?: string | null
          updated_at?: string
          website?: string | null
        }
        Update: {
          account_status?: string
          active_brand_id?: string | null
          address_line1?: string | null
          assets_limit?: number
          billing_status?: string
          city?: string | null
          company_email?: string | null
          company_phone?: string | null
          country?: string | null
          created_at?: string
          deleted_by_user_id?: string | null
          favicon_url?: string | null
          hard_delete_at?: string | null
          id?: string
          industry?: string | null
          legal_name?: string | null
          logo_url?: string | null
          max_brands?: number
          name?: string
          owner_id?: string
          paused_at?: string | null
          paused_reason?: string | null
          plan?: string
          postal_code?: string | null
          restored_at?: string | null
          slug?: string
          soft_deleted_at?: string | null
          state?: string | null
          updated_at?: string
          website?: string | null
        }
        Relationships: []
      }
      profiles: {
        Row: {
          account_status: string
          account_type: string
          avatar_url: string | null
          bio: string | null
          city: string | null
          country: string | null
          created_at: string
          credits: number
          display_name: string | null
          email: string | null
          id: string
          linkedin_url: string | null
          name: string | null
          onboarding_completed: boolean
          personal_logo_url: string | null
          phone: string | null
          plan: string
          primary_color: string | null
          role: string
          role_title: string | null
          timezone: string | null
          typography_style: string | null
          updated_at: string
          user_id: string
          website: string | null
        }
        ComputedFields: never
        Insert: {
          account_status?: string
          account_type?: string
          avatar_url?: string | null
          bio?: string | null
          city?: string | null
          country?: string | null
          created_at?: string
          credits?: number
          display_name?: string | null
          email?: string | null
          id?: string
          linkedin_url?: string | null
          name?: string | null
          onboarding_completed?: boolean
          personal_logo_url?: string | null
          phone?: string | null
          plan?: string
          primary_color?: string | null
          role?: string
          role_title?: string | null
          timezone?: string | null
          typography_style?: string | null
          updated_at?: string
          user_id: string
          website?: string | null
        }
        Update: {
          account_status?: string
          account_type?: string
          avatar_url?: string | null
          bio?: string | null
          city?: string | null
          country?: string | null
          created_at?: string
          credits?: number
          display_name?: string | null
          email?: string | null
          id?: string
          linkedin_url?: string | null
          name?: string | null
          onboarding_completed?: boolean
          personal_logo_url?: string | null
          phone?: string | null
          plan?: string
          primary_color?: string | null
          role?: string
          role_title?: string | null
          timezone?: string | null
          typography_style?: string | null
          updated_at?: string
          user_id?: string
          website?: string | null
        }
        Relationships: []
      }
      provider_models: {
        Row: {
          cost_multiplier: number | null
          created_at: string
          display_name: string
          fallback_priority: number | null
          id: string
          is_enabled: boolean
          max_resolution: string | null
          max_seconds: number | null
          modalities: string[]
          model_key: string
          native_audio: boolean
          provider_id: string
          quality_tier: string
        }
        ComputedFields: never
        Insert: {
          cost_multiplier?: number | null
          created_at?: string
          display_name: string
          fallback_priority?: number | null
          id?: string
          is_enabled?: boolean
          max_resolution?: string | null
          max_seconds?: number | null
          modalities?: string[]
          model_key: string
          native_audio?: boolean
          provider_id: string
          quality_tier?: string
        }
        Update: {
          cost_multiplier?: number | null
          created_at?: string
          display_name?: string
          fallback_priority?: number | null
          id?: string
          is_enabled?: boolean
          max_resolution?: string | null
          max_seconds?: number | null
          modalities?: string[]
          model_key?: string
          native_audio?: boolean
          provider_id?: string
          quality_tier?: string
        }
        Relationships: [
          {
            foreignKeyName: "provider_models_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: false
            referencedRelation: "video_providers"
            referencedColumns: ["id"]
          },
        ]
      }
      provider_routing_rules: {
        Row: {
          created_at: string
          failure_count: number | null
          fallback_provider_ids: string[] | null
          health_status: string | null
          id: string
          is_active: boolean
          last_health_check: string | null
          max_failures_before_disable: number | null
          modality: string
          primary_provider_id: string | null
          priority: number
          quality_tier: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          failure_count?: number | null
          fallback_provider_ids?: string[] | null
          health_status?: string | null
          id?: string
          is_active?: boolean
          last_health_check?: string | null
          max_failures_before_disable?: number | null
          modality: string
          primary_provider_id?: string | null
          priority?: number
          quality_tier: string
        }
        Update: {
          created_at?: string
          failure_count?: number | null
          fallback_provider_ids?: string[] | null
          health_status?: string | null
          id?: string
          is_active?: boolean
          last_health_check?: string | null
          max_failures_before_disable?: number | null
          modality?: string
          primary_provider_id?: string | null
          priority?: number
          quality_tier?: string
        }
        Relationships: [
          {
            foreignKeyName: "provider_routing_rules_primary_provider_id_fkey"
            columns: ["primary_provider_id"]
            isOneToOne: false
            referencedRelation: "video_providers"
            referencedColumns: ["id"]
          },
        ]
      }
      render_caps: {
        Row: {
          created_at: string
          final_render_count: number
          id: string
          is_preview: boolean
          max_final_renders: number
          updated_at: string
          user_id: string
          video_job_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          final_render_count?: number
          id?: string
          is_preview?: boolean
          max_final_renders?: number
          updated_at?: string
          user_id: string
          video_job_id?: string | null
        }
        Update: {
          created_at?: string
          final_render_count?: number
          id?: string
          is_preview?: boolean
          max_final_renders?: number
          updated_at?: string
          user_id?: string
          video_job_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "render_caps_video_job_id_fkey"
            columns: ["video_job_id"]
            isOneToOne: false
            referencedRelation: "video_jobs"
            referencedColumns: ["id"]
          },
        ]
      }
      render_jobs: {
        Row: {
          actual_duration_ms: number | null
          aspect_ratio: string | null
          brand_id: string | null
          clip_index: number
          clip_path: string | null
          completed_at: string | null
          created_at: string
          credit_cost: number | null
          credit_ledger_id: string | null
          error_code: string | null
          error_message: string | null
          estimated_duration_ms: number | null
          failed_at: string | null
          id: string
          input_media_object_id: string | null
          is_preview: boolean | null
          lease_at: string | null
          logs: Json | null
          max_retries: number
          metadata: Json | null
          next_retry_at: string | null
          org_id: string | null
          output_id: string | null
          output_media_object_id: string | null
          params: Json | null
          progress: number
          provider_job_id: string | null
          provider_model: string | null
          provider_name: string | null
          quality_tier: string | null
          retry_count: number
          started_at: string | null
          status: string
          submitted_at: string | null
          type: string
          updated_at: string
          user_id: string
          video_job_id: string | null
        }
        ComputedFields: never
        Insert: {
          actual_duration_ms?: number | null
          aspect_ratio?: string | null
          brand_id?: string | null
          clip_index?: number
          clip_path?: string | null
          completed_at?: string | null
          created_at?: string
          credit_cost?: number | null
          credit_ledger_id?: string | null
          error_code?: string | null
          error_message?: string | null
          estimated_duration_ms?: number | null
          failed_at?: string | null
          id?: string
          input_media_object_id?: string | null
          is_preview?: boolean | null
          lease_at?: string | null
          logs?: Json | null
          max_retries?: number
          metadata?: Json | null
          next_retry_at?: string | null
          org_id?: string | null
          output_id?: string | null
          output_media_object_id?: string | null
          params?: Json | null
          progress?: number
          provider_job_id?: string | null
          provider_model?: string | null
          provider_name?: string | null
          quality_tier?: string | null
          retry_count?: number
          started_at?: string | null
          status?: string
          submitted_at?: string | null
          type?: string
          updated_at?: string
          user_id: string
          video_job_id?: string | null
        }
        Update: {
          actual_duration_ms?: number | null
          aspect_ratio?: string | null
          brand_id?: string | null
          clip_index?: number
          clip_path?: string | null
          completed_at?: string | null
          created_at?: string
          credit_cost?: number | null
          credit_ledger_id?: string | null
          error_code?: string | null
          error_message?: string | null
          estimated_duration_ms?: number | null
          failed_at?: string | null
          id?: string
          input_media_object_id?: string | null
          is_preview?: boolean | null
          lease_at?: string | null
          logs?: Json | null
          max_retries?: number
          metadata?: Json | null
          next_retry_at?: string | null
          org_id?: string | null
          output_id?: string | null
          output_media_object_id?: string | null
          params?: Json | null
          progress?: number
          provider_job_id?: string | null
          provider_model?: string | null
          provider_name?: string | null
          quality_tier?: string | null
          retry_count?: number
          started_at?: string | null
          status?: string
          submitted_at?: string | null
          type?: string
          updated_at?: string
          user_id?: string
          video_job_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "render_jobs_brand_id_fkey"
            columns: ["brand_id"]
            isOneToOne: false
            referencedRelation: "business_dna"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "render_jobs_input_media_object_id_fkey"
            columns: ["input_media_object_id"]
            isOneToOne: false
            referencedRelation: "media_objects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "render_jobs_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "render_jobs_output_id_fkey"
            columns: ["output_id"]
            isOneToOne: false
            referencedRelation: "video_outputs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "render_jobs_output_media_object_id_fkey"
            columns: ["output_media_object_id"]
            isOneToOne: false
            referencedRelation: "media_objects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "render_jobs_video_job_id_fkey"
            columns: ["video_job_id"]
            isOneToOne: false
            referencedRelation: "video_jobs"
            referencedColumns: ["id"]
          },
        ]
      }
      scheduled_posts: {
        Row: {
          anomaly_flag: Json | null
          asset_id: string | null
          campaign_id: string | null
          caption: string | null
          content: string | null
          created_at: string
          error_message: string | null
          hashtags: string[] | null
          id: string
          image_url: string | null
          influencer_id: string | null
          media_object_id: string | null
          platform: string
          platforms: string[] | null
          published_at: string | null
          retry_count: number | null
          scheduled_for: string
          status: string
          timezone: string | null
          user_id: string
          video_output_id: string | null
          workflow_id: string | null
        }
        ComputedFields: never
        Insert: {
          anomaly_flag?: Json | null
          asset_id?: string | null
          campaign_id?: string | null
          caption?: string | null
          content?: string | null
          created_at?: string
          error_message?: string | null
          hashtags?: string[] | null
          id?: string
          image_url?: string | null
          influencer_id?: string | null
          media_object_id?: string | null
          platform: string
          platforms?: string[] | null
          published_at?: string | null
          retry_count?: number | null
          scheduled_for: string
          status?: string
          timezone?: string | null
          user_id: string
          video_output_id?: string | null
          workflow_id?: string | null
        }
        Update: {
          anomaly_flag?: Json | null
          asset_id?: string | null
          campaign_id?: string | null
          caption?: string | null
          content?: string | null
          created_at?: string
          error_message?: string | null
          hashtags?: string[] | null
          id?: string
          image_url?: string | null
          influencer_id?: string | null
          media_object_id?: string | null
          platform?: string
          platforms?: string[] | null
          published_at?: string | null
          retry_count?: number | null
          scheduled_for?: string
          status?: string
          timezone?: string | null
          user_id?: string
          video_output_id?: string | null
          workflow_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "scheduled_posts_asset_id_fkey"
            columns: ["asset_id"]
            isOneToOne: false
            referencedRelation: "asset_library"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "scheduled_posts_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "unified_campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "scheduled_posts_influencer_id_fkey"
            columns: ["influencer_id"]
            isOneToOne: false
            referencedRelation: "influencers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "scheduled_posts_media_object_id_fkey"
            columns: ["media_object_id"]
            isOneToOne: false
            referencedRelation: "media_objects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "scheduled_posts_video_output_id_fkey"
            columns: ["video_output_id"]
            isOneToOne: false
            referencedRelation: "video_outputs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "scheduled_posts_workflow_id_fkey"
            columns: ["workflow_id"]
            isOneToOne: false
            referencedRelation: "museflow_workflows"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "scheduled_posts_workflow_id_fkey"
            columns: ["workflow_id"]
            isOneToOne: false
            referencedRelation: "workflow_pipeline"
            referencedColumns: ["workflow_id"]
          },
        ]
      }
      sector_packs: {
        Row: {
          created_at: string
          description: string | null
          faqs: NonNullable<Json>
          id: string
          identity_template: NonNullable<Json>
          is_published: boolean
          kpi_defaults: NonNullable<Json>
          name: string
          policies: NonNullable<Json>
          services: NonNullable<Json>
          slug: string
          test_scenarios: NonNullable<Json>
          updated_at: string
          version: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          faqs?: NonNullable<Json>
          id?: string
          identity_template?: NonNullable<Json>
          is_published?: boolean
          kpi_defaults?: NonNullable<Json>
          name: string
          policies?: NonNullable<Json>
          services?: NonNullable<Json>
          slug: string
          test_scenarios?: NonNullable<Json>
          updated_at?: string
          version?: number
        }
        Update: {
          created_at?: string
          description?: string | null
          faqs?: NonNullable<Json>
          id?: string
          identity_template?: NonNullable<Json>
          is_published?: boolean
          kpi_defaults?: NonNullable<Json>
          name?: string
          policies?: NonNullable<Json>
          services?: NonNullable<Json>
          slug?: string
          test_scenarios?: NonNullable<Json>
          updated_at?: string
          version?: number
        }
        Relationships: []
      }
      social_connection_tokens: {
        Row: {
          connection_id: string
          token_ciphertext: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          connection_id: string
          token_ciphertext: string
          updated_at?: string
        }
        Update: {
          connection_id?: string
          token_ciphertext?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "social_connection_tokens_connection_id_fkey"
            columns: ["connection_id"]
            isOneToOne: true
            referencedRelation: "social_connections"
            referencedColumns: ["id"]
          },
        ]
      }
      social_connections: {
        Row: {
          access_token_encrypted: string | null
          connection_metadata: Json | null
          created_at: string
          expires_at: string | null
          id: string
          is_valid: boolean | null
          last_error: string | null
          last_verified_at: string | null
          org_id: string | null
          platform: string
          platform_user_id: string | null
          platform_username: string | null
          refresh_token: string | null
          refresh_token_encrypted: string | null
          scopes: string[] | null
          token_expires_at: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          access_token_encrypted?: string | null
          connection_metadata?: Json | null
          created_at?: string
          expires_at?: string | null
          id?: string
          is_valid?: boolean | null
          last_error?: string | null
          last_verified_at?: string | null
          org_id?: string | null
          platform: string
          platform_user_id?: string | null
          platform_username?: string | null
          refresh_token?: string | null
          refresh_token_encrypted?: string | null
          scopes?: string[] | null
          token_expires_at?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          access_token_encrypted?: string | null
          connection_metadata?: Json | null
          created_at?: string
          expires_at?: string | null
          id?: string
          is_valid?: boolean | null
          last_error?: string | null
          last_verified_at?: string | null
          org_id?: string | null
          platform?: string
          platform_user_id?: string | null
          platform_username?: string | null
          refresh_token?: string | null
          refresh_token_encrypted?: string | null
          scopes?: string[] | null
          token_expires_at?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "social_connections_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      social_posts: {
        Row: {
          claimed_at: string | null
          connection_id: string | null
          content: string | null
          created_at: string
          error_message: string | null
          id: string
          image_url: string | null
          metrics: Json | null
          permalink: string | null
          platform: string | null
          platform_post_id: string | null
          provider_ref: string | null
          published_at: string | null
          retry_count: number | null
          scheduled_for: string | null
          scheduled_post_id: string | null
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          claimed_at?: string | null
          connection_id?: string | null
          content?: string | null
          created_at?: string
          error_message?: string | null
          id?: string
          image_url?: string | null
          metrics?: Json | null
          permalink?: string | null
          platform?: string | null
          platform_post_id?: string | null
          provider_ref?: string | null
          published_at?: string | null
          retry_count?: number | null
          scheduled_for?: string | null
          scheduled_post_id?: string | null
          status?: string
          user_id: string
        }
        Update: {
          claimed_at?: string | null
          connection_id?: string | null
          content?: string | null
          created_at?: string
          error_message?: string | null
          id?: string
          image_url?: string | null
          metrics?: Json | null
          permalink?: string | null
          platform?: string | null
          platform_post_id?: string | null
          provider_ref?: string | null
          published_at?: string | null
          retry_count?: number | null
          scheduled_for?: string | null
          scheduled_post_id?: string | null
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "social_posts_connection_id_fkey"
            columns: ["connection_id"]
            isOneToOne: false
            referencedRelation: "social_connections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "social_posts_scheduled_post_id_fkey"
            columns: ["scheduled_post_id"]
            isOneToOne: false
            referencedRelation: "scheduled_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      system_influencers: {
        Row: {
          avatar_url: string | null
          behavioral_constraints: string | null
          camera_rules: string | null
          created_at: string
          id: string
          name: string
          persona_description: string | null
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          behavioral_constraints?: string | null
          camera_rules?: string | null
          created_at?: string
          id?: string
          name: string
          persona_description?: string | null
        }
        Update: {
          avatar_url?: string | null
          behavioral_constraints?: string | null
          camera_rules?: string | null
          created_at?: string
          id?: string
          name?: string
          persona_description?: string | null
        }
        Relationships: []
      }
      training_jobs: {
        Row: {
          brand_id: string | null
          completed_at: string | null
          created_at: string
          credit_cost: number
          error_message: string | null
          id: string
          influencer_id: string | null
          input_media_object_ids: NonNullable<Json>
          logs: Json | null
          max_retries: number
          org_id: string | null
          output_model_registry_id: string | null
          progress: number
          provider_job_id: string | null
          retry_count: number
          started_at: string | null
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          brand_id?: string | null
          completed_at?: string | null
          created_at?: string
          credit_cost?: number
          error_message?: string | null
          id?: string
          influencer_id?: string | null
          input_media_object_ids?: NonNullable<Json>
          logs?: Json | null
          max_retries?: number
          org_id?: string | null
          output_model_registry_id?: string | null
          progress?: number
          provider_job_id?: string | null
          retry_count?: number
          started_at?: string | null
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          brand_id?: string | null
          completed_at?: string | null
          created_at?: string
          credit_cost?: number
          error_message?: string | null
          id?: string
          influencer_id?: string | null
          input_media_object_ids?: NonNullable<Json>
          logs?: Json | null
          max_retries?: number
          org_id?: string | null
          output_model_registry_id?: string | null
          progress?: number
          provider_job_id?: string | null
          retry_count?: number
          started_at?: string | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "training_jobs_brand_id_fkey"
            columns: ["brand_id"]
            isOneToOne: false
            referencedRelation: "business_dna"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "training_jobs_influencer_id_fkey"
            columns: ["influencer_id"]
            isOneToOne: false
            referencedRelation: "influencers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "training_jobs_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "training_jobs_output_model_registry_id_fkey"
            columns: ["output_model_registry_id"]
            isOneToOne: false
            referencedRelation: "model_registry"
            referencedColumns: ["id"]
          },
        ]
      }
      unified_campaigns: {
        Row: {
          angle: string | null
          brand_id: string | null
          clicks: number | null
          conversions: number | null
          created_at: string
          demand_config: NonNullable<Json>
          id: string
          impressions: number | null
          leads_count: number | null
          name: string
          org_id: string | null
          rationale: string | null
          status: string
          target_icp: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          angle?: string | null
          brand_id?: string | null
          clicks?: number | null
          conversions?: number | null
          created_at?: string
          demand_config?: NonNullable<Json>
          id?: string
          impressions?: number | null
          leads_count?: number | null
          name: string
          org_id?: string | null
          rationale?: string | null
          status?: string
          target_icp?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          angle?: string | null
          brand_id?: string | null
          clicks?: number | null
          conversions?: number | null
          created_at?: string
          demand_config?: NonNullable<Json>
          id?: string
          impressions?: number | null
          leads_count?: number | null
          name?: string
          org_id?: string | null
          rationale?: string | null
          status?: string
          target_icp?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "unified_campaigns_brand_id_fkey"
            columns: ["brand_id"]
            isOneToOne: false
            referencedRelation: "business_dna"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "unified_campaigns_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      usage_events: {
        Row: {
          created_at: string
          credits_used: number
          event_type: string
          id: string
          metadata: Json | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          credits_used?: number
          event_type: string
          id?: string
          metadata?: Json | null
          user_id: string
        }
        Update: {
          created_at?: string
          credits_used?: number
          event_type?: string
          id?: string
          metadata?: Json | null
          user_id?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      video_assets: {
        Row: {
          asset_type: string
          created_at: string
          id: string
          job_id: string | null
          metadata_json: Json | null
          org_id: string | null
          storage_path: string | null
          thumb_path: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          asset_type?: string
          created_at?: string
          id?: string
          job_id?: string | null
          metadata_json?: Json | null
          org_id?: string | null
          storage_path?: string | null
          thumb_path?: string | null
          user_id: string
        }
        Update: {
          asset_type?: string
          created_at?: string
          id?: string
          job_id?: string | null
          metadata_json?: Json | null
          org_id?: string | null
          storage_path?: string | null
          thumb_path?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "video_assets_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "video_jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "video_assets_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      video_audit_log: {
        Row: {
          action: string
          created_at: string
          id: string
          metadata_json: Json | null
          org_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          created_at?: string
          id?: string
          metadata_json?: Json | null
          org_id?: string | null
          user_id: string
        }
        Update: {
          action?: string
          created_at?: string
          id?: string
          metadata_json?: Json | null
          org_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "video_audit_log_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      video_jobs: {
        Row: {
          assembling_at: string | null
          attempts: number
          completed_at: string | null
          created_at: string
          credits_charged: number | null
          credits_estimated: number | null
          error: string | null
          id: string
          influencer_id: string | null
          input_refs: Json | null
          is_preview: boolean
          job_type: string | null
          lip_sync: boolean | null
          model_id: string | null
          org_id: string | null
          output_url: string | null
          progress: number | null
          project_id: string | null
          provider: string | null
          provider_id: string | null
          quality_tier: string | null
          request_id: string | null
          retake_parent_id: string | null
          script_id: string | null
          status: string
          title: string | null
          updated_at: string
          user_id: string
          workflow_id: string | null
        }
        ComputedFields: never
        Insert: {
          assembling_at?: string | null
          attempts?: number
          completed_at?: string | null
          created_at?: string
          credits_charged?: number | null
          credits_estimated?: number | null
          error?: string | null
          id?: string
          influencer_id?: string | null
          input_refs?: Json | null
          is_preview?: boolean
          job_type?: string | null
          lip_sync?: boolean | null
          model_id?: string | null
          org_id?: string | null
          output_url?: string | null
          progress?: number | null
          project_id?: string | null
          provider?: string | null
          provider_id?: string | null
          quality_tier?: string | null
          request_id?: string | null
          retake_parent_id?: string | null
          script_id?: string | null
          status?: string
          title?: string | null
          updated_at?: string
          user_id: string
          workflow_id?: string | null
        }
        Update: {
          assembling_at?: string | null
          attempts?: number
          completed_at?: string | null
          created_at?: string
          credits_charged?: number | null
          credits_estimated?: number | null
          error?: string | null
          id?: string
          influencer_id?: string | null
          input_refs?: Json | null
          is_preview?: boolean
          job_type?: string | null
          lip_sync?: boolean | null
          model_id?: string | null
          org_id?: string | null
          output_url?: string | null
          progress?: number | null
          project_id?: string | null
          provider?: string | null
          provider_id?: string | null
          quality_tier?: string | null
          request_id?: string | null
          retake_parent_id?: string | null
          script_id?: string | null
          status?: string
          title?: string | null
          updated_at?: string
          user_id?: string
          workflow_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "video_jobs_influencer_id_fkey"
            columns: ["influencer_id"]
            isOneToOne: false
            referencedRelation: "influencers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "video_jobs_model_id_fkey"
            columns: ["model_id"]
            isOneToOne: false
            referencedRelation: "provider_models"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "video_jobs_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "video_jobs_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: false
            referencedRelation: "video_providers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "video_jobs_retake_parent_id_fkey"
            columns: ["retake_parent_id"]
            isOneToOne: false
            referencedRelation: "video_jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "video_jobs_script_id_fkey"
            columns: ["script_id"]
            isOneToOne: false
            referencedRelation: "video_scripts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "video_jobs_workflow_id_fkey"
            columns: ["workflow_id"]
            isOneToOne: false
            referencedRelation: "museflow_workflows"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "video_jobs_workflow_id_fkey"
            columns: ["workflow_id"]
            isOneToOne: false
            referencedRelation: "workflow_pipeline"
            referencedColumns: ["workflow_id"]
          },
        ]
      }
      video_outputs: {
        Row: {
          aspect_ratio: string
          brand_id: string | null
          created_at: string
          credit_cost: number
          format_preset: string
          height: number
          id: string
          is_preview: boolean
          media_object_id: string | null
          org_id: string | null
          output_url: string | null
          quality: string
          status: string
          thumb_url: string | null
          updated_at: string
          user_id: string
          video_job_id: string | null
          width: number
        }
        ComputedFields: never
        Insert: {
          aspect_ratio?: string
          brand_id?: string | null
          created_at?: string
          credit_cost?: number
          format_preset?: string
          height?: number
          id?: string
          is_preview?: boolean
          media_object_id?: string | null
          org_id?: string | null
          output_url?: string | null
          quality?: string
          status?: string
          thumb_url?: string | null
          updated_at?: string
          user_id: string
          video_job_id?: string | null
          width?: number
        }
        Update: {
          aspect_ratio?: string
          brand_id?: string | null
          created_at?: string
          credit_cost?: number
          format_preset?: string
          height?: number
          id?: string
          is_preview?: boolean
          media_object_id?: string | null
          org_id?: string | null
          output_url?: string | null
          quality?: string
          status?: string
          thumb_url?: string | null
          updated_at?: string
          user_id?: string
          video_job_id?: string | null
          width?: number
        }
        Relationships: [
          {
            foreignKeyName: "video_outputs_brand_id_fkey"
            columns: ["brand_id"]
            isOneToOne: false
            referencedRelation: "business_dna"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "video_outputs_media_object_id_fkey"
            columns: ["media_object_id"]
            isOneToOne: false
            referencedRelation: "media_objects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "video_outputs_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "video_outputs_video_job_id_fkey"
            columns: ["video_job_id"]
            isOneToOne: false
            referencedRelation: "video_jobs"
            referencedColumns: ["id"]
          },
        ]
      }
      video_providers: {
        Row: {
          allowed_plans: string[] | null
          business_status_reason: string | null
          cost_multiplier: number | null
          created_at: string
          global_status: string
          id: string
          logo_url: string | null
          name: string
          provider_type: string
          region_constraints: string[] | null
          sla_tier: string | null
          slug: string
          status: string
          supports_a2v: boolean
          supports_i2v: boolean
          supports_retake: boolean
          supports_t2v: boolean
          website_url: string | null
        }
        ComputedFields: never
        Insert: {
          allowed_plans?: string[] | null
          business_status_reason?: string | null
          cost_multiplier?: number | null
          created_at?: string
          global_status?: string
          id?: string
          logo_url?: string | null
          name: string
          provider_type?: string
          region_constraints?: string[] | null
          sla_tier?: string | null
          slug: string
          status?: string
          supports_a2v?: boolean
          supports_i2v?: boolean
          supports_retake?: boolean
          supports_t2v?: boolean
          website_url?: string | null
        }
        Update: {
          allowed_plans?: string[] | null
          business_status_reason?: string | null
          cost_multiplier?: number | null
          created_at?: string
          global_status?: string
          id?: string
          logo_url?: string | null
          name?: string
          provider_type?: string
          region_constraints?: string[] | null
          sla_tier?: string | null
          slug?: string
          status?: string
          supports_a2v?: boolean
          supports_i2v?: boolean
          supports_retake?: boolean
          supports_t2v?: boolean
          website_url?: string | null
        }
        Relationships: []
      }
      video_quotas: {
        Row: {
          concurrent_jobs_limit: number
          daily_seconds_limit: number
          daily_seconds_used: number
          id: string
          last_daily_reset: string | null
          last_monthly_reset: string | null
          monthly_seconds_limit: number
          monthly_seconds_used: number
          org_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          concurrent_jobs_limit?: number
          daily_seconds_limit?: number
          daily_seconds_used?: number
          id?: string
          last_daily_reset?: string | null
          last_monthly_reset?: string | null
          monthly_seconds_limit?: number
          monthly_seconds_used?: number
          org_id: string
          updated_at?: string
        }
        Update: {
          concurrent_jobs_limit?: number
          daily_seconds_limit?: number
          daily_seconds_used?: number
          id?: string
          last_daily_reset?: string | null
          last_monthly_reset?: string | null
          monthly_seconds_limit?: number
          monthly_seconds_used?: number
          org_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "video_quotas_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: true
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      video_scenes: {
        Row: {
          aspect_ratio: string | null
          created_at: string
          duration: number | null
          id: string
          prompt: string | null
          scene_number: number
          video_job_id: string
        }
        ComputedFields: never
        Insert: {
          aspect_ratio?: string | null
          created_at?: string
          duration?: number | null
          id?: string
          prompt?: string | null
          scene_number?: number
          video_job_id: string
        }
        Update: {
          aspect_ratio?: string | null
          created_at?: string
          duration?: number | null
          id?: string
          prompt?: string | null
          scene_number?: number
          video_job_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "video_scenes_video_job_id_fkey"
            columns: ["video_job_id"]
            isOneToOne: false
            referencedRelation: "video_jobs"
            referencedColumns: ["id"]
          },
        ]
      }
      video_scripts: {
        Row: {
          created_at: string
          delivery_notes: string | null
          duration: number | null
          id: string
          platform: string | null
          scenes: Json | null
          script_type: string | null
          title: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          delivery_notes?: string | null
          duration?: number | null
          id?: string
          platform?: string | null
          scenes?: Json | null
          script_type?: string | null
          title?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          delivery_notes?: string | null
          duration?: number | null
          id?: string
          platform?: string | null
          scenes?: Json | null
          script_type?: string | null
          title?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      video_versions: {
        Row: {
          created_at: string
          id: string
          job_id: string | null
          label: string | null
          parent_asset_id: string
          version_number: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          job_id?: string | null
          label?: string | null
          parent_asset_id: string
          version_number?: number
        }
        Update: {
          created_at?: string
          id?: string
          job_id?: string | null
          label?: string | null
          parent_asset_id?: string
          version_number?: number
        }
        Relationships: [
          {
            foreignKeyName: "video_versions_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "video_jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "video_versions_parent_asset_id_fkey"
            columns: ["parent_asset_id"]
            isOneToOne: false
            referencedRelation: "video_assets"
            referencedColumns: ["id"]
          },
        ]
      }
      white_label_settings: {
        Row: {
          accent_color: string | null
          brand_font: string | null
          brand_name: string | null
          client_portal_mode: string | null
          created_at: string
          custom_domain: string | null
          custom_footer: string | null
          custom_login_url: string | null
          domain_verification_token: string | null
          domain_verified: boolean | null
          email_header_logo_url: string | null
          favicon_url: string | null
          hide_branding: boolean | null
          id: string
          logo_url: string | null
          org_id: string
          primary_color: string | null
          secondary_color: string | null
          support_email: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          accent_color?: string | null
          brand_font?: string | null
          brand_name?: string | null
          client_portal_mode?: string | null
          created_at?: string
          custom_domain?: string | null
          custom_footer?: string | null
          custom_login_url?: string | null
          domain_verification_token?: string | null
          domain_verified?: boolean | null
          email_header_logo_url?: string | null
          favicon_url?: string | null
          hide_branding?: boolean | null
          id?: string
          logo_url?: string | null
          org_id: string
          primary_color?: string | null
          secondary_color?: string | null
          support_email?: string | null
          updated_at?: string
        }
        Update: {
          accent_color?: string | null
          brand_font?: string | null
          brand_name?: string | null
          client_portal_mode?: string | null
          created_at?: string
          custom_domain?: string | null
          custom_footer?: string | null
          custom_login_url?: string | null
          domain_verification_token?: string | null
          domain_verified?: boolean | null
          email_header_logo_url?: string | null
          favicon_url?: string | null
          hide_branding?: boolean | null
          id?: string
          logo_url?: string | null
          org_id?: string
          primary_color?: string | null
          secondary_color?: string | null
          support_email?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "white_label_settings_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: true
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      workflow_pipeline: {
        Row: {
          approved: number | null
          assets: number | null
          comments: number | null
          failed: number | null
          likes: number | null
          making: number | null
          published: number | null
          scheduled: number | null
          shares: number | null
          to_review: number | null
          views: number | null
          workflow_id: string | null
        }
        ComputedFields: never
        Relationships: []
      }
    }
    Functions: {
      can_submit_review: { Args: { p_user: string }; Returns: boolean }
      change_scheduled_post: {
        Args: { p_action: string; p_id: string; p_when?: string }
        Returns: undefined
      }
      claim_due_posts: {
        Args: { p_max?: number; p_user?: string }
        Returns: {
          claimed_at: string | null
          connection_id: string | null
          content: string | null
          created_at: string
          error_message: string | null
          id: string
          image_url: string | null
          metrics: Json | null
          permalink: string | null
          platform: string | null
          platform_post_id: string | null
          provider_ref: string | null
          published_at: string | null
          retry_count: number | null
          scheduled_for: string | null
          scheduled_post_id: string | null
          status: string
          user_id: string
        }[]
        SetofOptions: {
          from: "*"
          to: "social_posts"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      claim_render_jobs: {
        Args: { p_max?: number; p_user?: string }
        Returns: {
          actual_duration_ms: number | null
          aspect_ratio: string | null
          brand_id: string | null
          clip_index: number
          clip_path: string | null
          completed_at: string | null
          created_at: string
          credit_cost: number | null
          credit_ledger_id: string | null
          error_code: string | null
          error_message: string | null
          estimated_duration_ms: number | null
          failed_at: string | null
          id: string
          input_media_object_id: string | null
          is_preview: boolean | null
          lease_at: string | null
          logs: Json | null
          max_retries: number
          metadata: Json | null
          next_retry_at: string | null
          org_id: string | null
          output_id: string | null
          output_media_object_id: string | null
          params: Json | null
          progress: number
          provider_job_id: string | null
          provider_model: string | null
          provider_name: string | null
          quality_tier: string | null
          retry_count: number
          started_at: string | null
          status: string
          submitted_at: string | null
          type: string
          updated_at: string
          user_id: string
          video_job_id: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "render_jobs"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      deduct_credits: {
        Args: {
          p_amount: number
          p_idempotency_key?: string
          p_reason: string
          p_reference_id?: string
          p_reference_type?: string
          p_user_id: string
        }
        Returns: Json
      }
      fail_content_operation: {
        Args: { p_id: string; p_message: string; p_unknown?: boolean }
        Returns: undefined
      }
      fail_video_job: {
        Args: { p_error: string; p_job: string }
        Returns: boolean
      }
      get_credits_remaining: { Args: { p_user_id: string }; Returns: number }
      get_user_role: { Args: { p_user_id: string }; Returns: string }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      increment_render_count: { Args: { p_job_id: string }; Returns: boolean }
      is_admin: { Args: { p_user_id: string }; Returns: boolean }
      is_org_member: {
        Args: { p_org_id: string; p_user_id: string }
        Returns: boolean
      }
      record_post_results: {
        Args: { p_metrics: Json; p_post: string }
        Returns: undefined
      }
      refund_credits: {
        Args: {
          p_amount: number
          p_reason: string
          p_reference_id?: string
          p_reference_type?: string
          p_user_id: string
        }
        Returns: Json
      }
      schedule_content: {
        Args: {
          p_campaign_id?: string
          p_connection_ids: string[]
          p_items: Json
          p_timezone?: string
        }
        Returns: string[]
      }
      search_content_projects: {
        Args: { p_user: string; p_vector: number[] }
        Returns: {
          id: string
          similarity: number
          title: string
        }[]
      }
      start_content_operation: {
        Args: {
          p_action: string
          p_campaign: string
          p_credits: number
          p_id: string
          p_item: string
          p_project: string
          p_user: string
        }
        Returns: Json
      }
      start_video_job: {
        Args: {
          p_clips: Json
          p_credits: number
          p_job: Json
          p_request: string
          p_user: string
        }
        Returns: Json
      }
    }
    Enums: {
      account_status: "active" | "paused" | "soft_deleted"
      app_role: "super_admin" | "admin" | "user" | "team_member" | "read_only"
      billing_status: "active" | "billing_stopped"
      lifecycle_action:
        | "pause"
        | "unpause"
        | "stop_billing"
        | "downgrade"
        | "soft_delete"
        | "restore"
        | "hard_delete"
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
      account_status: ["active", "paused", "soft_deleted"],
      app_role: ["super_admin", "admin", "user", "team_member", "read_only"],
      billing_status: ["active", "billing_stopped"],
      lifecycle_action: [
        "pause",
        "unpause",
        "stop_billing",
        "downgrade",
        "soft_delete",
        "restore",
        "hard_delete",
      ],
    },
  },
} as const
