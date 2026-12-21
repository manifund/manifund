export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: '10.2.0 (e07807d)'
  }
  public: {
    Tables: {
      account_holds: {
        Row: {
          categories: string[] | null
          checked_at: string
          checked_full_name: string | null
          checked_username: string
          cleared_at: string | null
          cleared_by: string | null
          held_at: string | null
          model: string | null
          profile_id: string
          reason: string | null
        }
        Insert: {
          categories?: string[] | null
          checked_at?: string
          checked_full_name?: string | null
          checked_username: string
          cleared_at?: string | null
          cleared_by?: string | null
          held_at?: string | null
          model?: string | null
          profile_id: string
          reason?: string | null
        }
        Update: {
          categories?: string[] | null
          checked_at?: string
          checked_full_name?: string | null
          checked_username?: string
          cleared_at?: string | null
          cleared_by?: string | null
          held_at?: string | null
          model?: string | null
          profile_id?: string
          reason?: string | null
        }
        Relationships: [
          {
            foreignKeyName: 'account_holds_cleared_by_fkey'
            columns: ['cleared_by']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'account_holds_profile_id_fkey'
            columns: ['profile_id']
            isOneToOne: true
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
        ]
      }
      bids: {
        Row: {
          actor_id: string | null
          amount: number
          bidder: string
          created_at: string
          id: string
          project: string
          status: Database['public']['Enums']['bid_status']
          type: Database['public']['Enums']['bid_type']
          valuation: number
        }
        Insert: {
          actor_id?: string | null
          amount: number
          bidder: string
          created_at?: string
          id?: string
          project: string
          status?: Database['public']['Enums']['bid_status']
          type?: Database['public']['Enums']['bid_type']
          valuation: number
        }
        Update: {
          actor_id?: string | null
          amount?: number
          bidder?: string
          created_at?: string
          id?: string
          project?: string
          status?: Database['public']['Enums']['bid_status']
          type?: Database['public']['Enums']['bid_type']
          valuation?: number
        }
        Relationships: [
          {
            foreignKeyName: 'bids_bidder_fkey'
            columns: ['bidder']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'bids_project_fkey'
            columns: ['project']
            isOneToOne: false
            referencedRelation: 'projects'
            referencedColumns: ['id']
          },
        ]
      }
      causes: {
        Row: {
          cert_params: Json | null
          description: Json | null
          fund_id: string | null
          header_image_url: string
          open: boolean
          prize: boolean
          project_description_outline: string | null
          slug: string
          sort: number
          subtitle: string | null
          title: string
        }
        Insert: {
          cert_params?: Json | null
          description?: Json | null
          fund_id?: string | null
          header_image_url: string
          open?: boolean
          prize?: boolean
          project_description_outline?: string | null
          slug: string
          sort?: number
          subtitle?: string | null
          title: string
        }
        Update: {
          cert_params?: Json | null
          description?: Json | null
          fund_id?: string | null
          header_image_url?: string
          open?: boolean
          prize?: boolean
          project_description_outline?: string | null
          slug?: string
          sort?: number
          subtitle?: string | null
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: 'causes_fund_id_fkey'
            columns: ['fund_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
        ]
      }
      comment_reports: {
        Row: {
          categories: string[] | null
          comment_id: string
          created_at: string
          id: string
          is_spam: boolean
          note: string | null
          reporter_id: string | null
          resolution: string | null
          resolved_at: string | null
          resolved_by: string | null
          source: string
        }
        Insert: {
          categories?: string[] | null
          comment_id: string
          created_at?: string
          id?: string
          is_spam?: boolean
          note?: string | null
          reporter_id?: string | null
          resolution?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          source?: string
        }
        Update: {
          categories?: string[] | null
          comment_id?: string
          created_at?: string
          id?: string
          is_spam?: boolean
          note?: string | null
          reporter_id?: string | null
          resolution?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          source?: string
        }
        Relationships: [
          {
            foreignKeyName: 'comment_reports_comment_id_fkey'
            columns: ['comment_id']
            isOneToOne: false
            referencedRelation: 'comments'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'comment_reports_reporter_id_fkey'
            columns: ['reporter_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'comment_reports_resolved_by_fkey'
            columns: ['resolved_by']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
        ]
      }
      comment_revisions: {
        Row: {
          comment_id: string
          content: Json | null
          id: string
          note: string | null
          replaced_at: string
          written_at: string
          written_by: string | null
        }
        Insert: {
          comment_id: string
          content?: Json | null
          id?: string
          note?: string | null
          replaced_at?: string
          written_at: string
          written_by?: string | null
        }
        Update: {
          comment_id?: string
          content?: Json | null
          id?: string
          note?: string | null
          replaced_at?: string
          written_at?: string
          written_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: 'comment_revisions_comment_id_fkey'
            columns: ['comment_id']
            isOneToOne: false
            referencedRelation: 'comments'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'comment_revisions_written_by_fkey'
            columns: ['written_by']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
        ]
      }
      comment_rxns: {
        Row: {
          comment_id: string
          reaction: string
          reactor_id: string
          txn_id: string | null
        }
        Insert: {
          comment_id: string
          reaction: string
          reactor_id: string
          txn_id?: string | null
        }
        Update: {
          comment_id?: string
          reaction?: string
          reactor_id?: string
          txn_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: 'comment_rxns_comment_id_fkey'
            columns: ['comment_id']
            isOneToOne: false
            referencedRelation: 'comments'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'comment_rxns_reactor_id_fkey'
            columns: ['reactor_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'comment_rxns_txn_id_fkey'
            columns: ['txn_id']
            isOneToOne: false
            referencedRelation: 'txns'
            referencedColumns: ['id']
          },
        ]
      }
      comment_votes: {
        Row: {
          comment_id: string
          created_at: string
          magnitude: number
          voter_id: string
        }
        Insert: {
          comment_id: string
          created_at?: string
          magnitude: number
          voter_id: string
        }
        Update: {
          comment_id?: string
          created_at?: string
          magnitude?: number
          voter_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'comment_votes_comment_id_fkey'
            columns: ['comment_id']
            isOneToOne: false
            referencedRelation: 'comments'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'comment_votes_voter_id_fkey'
            columns: ['voter_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
        ]
      }
      comments: {
        Row: {
          ai_fraction: number | null
          ai_vote: number | null
          ai_vote_reason: string | null
          ai_written: boolean
          collapsed: boolean | null
          admin_seen_at: string | null
          admin_seen_by: string | null
          commenter: string
          content: Json | null
          created_at: string
          deleted_at: string | null
          deleted_by: string | null
          edit_note: string | null
          edited_at: string | null
          edited_by: string | null
          held_at: string | null
          held_categories: string[] | null
          id: string
          karma: number
          karma_breakdown: Json | null
          lang: string | null
          moderated_at: string | null
          org_id: string | null
          profile_id: string | null
          project: string | null
          removed_reason: string | null
          replying_to: string | null
          special_type: Database['public']['Enums']['comment_type'] | null
          translation: Json | null
          translation_model: string | null
        }
        Insert: {
          ai_fraction?: number | null
          ai_vote?: number | null
          ai_vote_reason?: string | null
          ai_written?: boolean
          collapsed?: never
          admin_seen_at?: string | null
          admin_seen_by?: string | null
          commenter: string
          content?: Json | null
          created_at?: string
          deleted_at?: string | null
          deleted_by?: string | null
          edit_note?: string | null
          edited_at?: string | null
          edited_by?: string | null
          held_at?: string | null
          held_categories?: string[] | null
          id?: string
          karma?: number
          karma_breakdown?: Json | null
          lang?: string | null
          moderated_at?: string | null
          org_id?: string | null
          profile_id?: string | null
          project?: string | null
          removed_reason?: string | null
          replying_to?: string | null
          special_type?: Database['public']['Enums']['comment_type'] | null
          translation?: Json | null
          translation_model?: string | null
        }
        Update: {
          ai_fraction?: number | null
          ai_vote?: number | null
          ai_vote_reason?: string | null
          ai_written?: boolean
          collapsed?: never
          admin_seen_at?: string | null
          admin_seen_by?: string | null
          commenter?: string
          content?: Json | null
          created_at?: string
          deleted_at?: string | null
          deleted_by?: string | null
          edit_note?: string | null
          edited_at?: string | null
          edited_by?: string | null
          held_at?: string | null
          held_categories?: string[] | null
          id?: string
          karma?: number
          karma_breakdown?: Json | null
          lang?: string | null
          moderated_at?: string | null
          org_id?: string | null
          profile_id?: string | null
          project?: string | null
          removed_reason?: string | null
          replying_to?: string | null
          special_type?: Database['public']['Enums']['comment_type'] | null
          translation?: Json | null
          translation_model?: string | null
        }
        Relationships: [
          {
            foreignKeyName: 'comments_admin_seen_by_fkey'
            columns: ['admin_seen_by']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'comments_commenter_fkey'
            columns: ['commenter']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'comments_deleted_by_fkey'
            columns: ['deleted_by']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'comments_edited_by_fkey'
            columns: ['edited_by']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'comments_org_id_fkey'
            columns: ['org_id']
            isOneToOne: false
            referencedRelation: 'orgs'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'comments_profile_id_fkey'
            columns: ['profile_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'comments_project_fkey'
            columns: ['project']
            isOneToOne: false
            referencedRelation: 'projects'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'comments_replying_to_fkey'
            columns: ['replying_to']
            isOneToOne: false
            referencedRelation: 'comments'
            referencedColumns: ['id']
          },
        ]
      }
      donor_survey_responses: {
        Row: {
          advice_sources: string | null
          already_given: string | null
          already_given_link: string | null
          capacity: string[]
          cause_ratings: Json
          charities_interested: string | null
          created_at: string
          dream_setup: string | null
          edit_token_hash: string | null
          email: string
          evaluation_approach: string | null
          full_name: string
          funds_vs_direct: number | null
          giving_2026: string | null
          giving_2027: string | null
          hours_per_month: string | null
          id: string
          is_public: boolean
          landscape_problems: string | null
          opportunity_frequency: string | null
          org: string | null
          other_thoughts: string | null
          profile_id: string | null
          referrals: string | null
          share_with_funders: boolean
          updated_at: string
          wants_call: boolean
          wants_events: boolean
          wants_opportunities: boolean | null
        }
        Insert: {
          advice_sources?: string | null
          already_given?: string | null
          already_given_link?: string | null
          capacity?: string[]
          cause_ratings?: Json
          charities_interested?: string | null
          created_at?: string
          dream_setup?: string | null
          edit_token_hash?: string | null
          email: string
          evaluation_approach?: string | null
          full_name: string
          funds_vs_direct?: number | null
          giving_2026?: string | null
          giving_2027?: string | null
          hours_per_month?: string | null
          id?: string
          is_public?: boolean
          landscape_problems?: string | null
          opportunity_frequency?: string | null
          org?: string | null
          other_thoughts?: string | null
          profile_id?: string | null
          referrals?: string | null
          share_with_funders?: boolean
          updated_at?: string
          wants_call?: boolean
          wants_events?: boolean
          wants_opportunities?: boolean | null
        }
        Update: {
          advice_sources?: string | null
          already_given?: string | null
          already_given_link?: string | null
          capacity?: string[]
          cause_ratings?: Json
          charities_interested?: string | null
          created_at?: string
          dream_setup?: string | null
          edit_token_hash?: string | null
          email?: string
          evaluation_approach?: string | null
          full_name?: string
          funds_vs_direct?: number | null
          giving_2026?: string | null
          giving_2027?: string | null
          hours_per_month?: string | null
          id?: string
          is_public?: boolean
          landscape_problems?: string | null
          opportunity_frequency?: string | null
          org?: string | null
          other_thoughts?: string | null
          profile_id?: string | null
          referrals?: string | null
          share_with_funders?: boolean
          updated_at?: string
          wants_call?: boolean
          wants_events?: boolean
          wants_opportunities?: boolean | null
        }
        Relationships: [
          {
            foreignKeyName: 'donor_survey_responses_profile_id_fkey'
            columns: ['profile_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
        ]
      }
      fund_allowances: {
        Row: {
          amount: number
          created_at: string
          details: Json
          fund_id: string
          id: string
          reason: string
          revoked_at: string | null
          user_id: string
        }
        Insert: {
          amount: number
          created_at?: string
          details?: Json
          fund_id: string
          id?: string
          reason: string
          revoked_at?: string | null
          user_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          details?: Json
          fund_id?: string
          id?: string
          reason?: string
          revoked_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      fund_admins: {
        Row: {
          created_at: string
          fund_id: string
          profile_id: string
        }
        Insert: {
          created_at?: string
          fund_id: string
          profile_id: string
        }
        Update: {
          created_at?: string
          fund_id?: string
          profile_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'fund_admins_fund_id_fkey'
            columns: ['fund_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'fund_admins_profile_id_fkey'
            columns: ['profile_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
        ]
      }
      grant_agreement_private: {
        Row: {
          created_at: string
          determination_letter_on_file: boolean
          foreign_withholding_flag: boolean
          project_id: string
          signatory_email: string | null
          signed_ip: string | null
          signed_user_agent: string | null
          signing_token_hash: string | null
          token_expires_at: string | null
          token_sent_at: string | null
          token_sent_to: string | null
          updated_at: string
          w8_received_at: string | null
          w9_received_at: string | null
        }
        Insert: {
          created_at?: string
          determination_letter_on_file?: boolean
          foreign_withholding_flag?: boolean
          project_id: string
          signatory_email?: string | null
          signed_ip?: string | null
          signed_user_agent?: string | null
          signing_token_hash?: string | null
          token_expires_at?: string | null
          token_sent_at?: string | null
          token_sent_to?: string | null
          updated_at?: string
          w8_received_at?: string | null
          w9_received_at?: string | null
        }
        Update: {
          created_at?: string
          determination_letter_on_file?: boolean
          foreign_withholding_flag?: boolean
          project_id?: string
          signatory_email?: string | null
          signed_ip?: string | null
          signed_user_agent?: string | null
          signing_token_hash?: string | null
          token_expires_at?: string | null
          token_sent_at?: string | null
          token_sent_to?: string | null
          updated_at?: string
          w8_received_at?: string | null
          w9_received_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: 'grant_agreement_private_project_id_fkey'
            columns: ['project_id']
            isOneToOne: true
            referencedRelation: 'projects'
            referencedColumns: ['id']
          },
        ]
      }
      grant_agreement_private_superseded: {
        Row: {
          created_at: string | null
          determination_letter_on_file: boolean | null
          foreign_withholding_flag: boolean | null
          project_id: string | null
          signatory_email: string | null
          signed_ip: string | null
          signed_user_agent: string | null
          signing_token_hash: string | null
          superseded_at: string | null
          token_expires_at: string | null
          token_sent_at: string | null
          token_sent_to: string | null
          updated_at: string | null
          w8_received_at: string | null
          w9_received_at: string | null
        }
        Insert: {
          created_at?: string | null
          determination_letter_on_file?: boolean | null
          foreign_withholding_flag?: boolean | null
          project_id?: string | null
          signatory_email?: string | null
          signed_ip?: string | null
          signed_user_agent?: string | null
          signing_token_hash?: string | null
          superseded_at?: string | null
          token_expires_at?: string | null
          token_sent_at?: string | null
          token_sent_to?: string | null
          updated_at?: string | null
          w8_received_at?: string | null
          w9_received_at?: string | null
        }
        Update: {
          created_at?: string | null
          determination_letter_on_file?: boolean | null
          foreign_withholding_flag?: boolean | null
          project_id?: string | null
          signatory_email?: string | null
          signed_ip?: string | null
          signed_user_agent?: string | null
          signing_token_hash?: string | null
          superseded_at?: string | null
          token_expires_at?: string | null
          token_sent_at?: string | null
          token_sent_to?: string | null
          updated_at?: string | null
          w8_received_at?: string | null
          w9_received_at?: string | null
        }
        Relationships: []
      }
      grant_agreements: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          completed_at: string | null
          foreign_no_tin: boolean
          lobbying_clause_excluded: boolean
          org_agreement_version: number | null
          project_description: Json | null
          project_id: string
          project_title: string | null
          recipient_address: string | null
          recipient_country: string | null
          recipient_entity_class: string | null
          recipient_name: string | null
          recipient_tax_id: string | null
          recipient_type: string
          rendered_document: string | null
          signatory_authority_attested: boolean
          signatory_name: string | null
          signed_at: string | null
          signed_off_site: boolean
          updates_committed_at: string | null
          version: number | null
        }
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          completed_at?: string | null
          foreign_no_tin?: boolean
          lobbying_clause_excluded?: boolean
          org_agreement_version?: number | null
          project_description?: Json | null
          project_id: string
          project_title?: string | null
          recipient_address?: string | null
          recipient_country?: string | null
          recipient_entity_class?: string | null
          recipient_name?: string | null
          recipient_tax_id?: string | null
          recipient_type?: string
          rendered_document?: string | null
          signatory_authority_attested?: boolean
          signatory_name?: string | null
          signed_at?: string | null
          signed_off_site?: boolean
          updates_committed_at?: string | null
          version?: number | null
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          completed_at?: string | null
          foreign_no_tin?: boolean
          lobbying_clause_excluded?: boolean
          org_agreement_version?: number | null
          project_description?: Json | null
          project_id?: string
          project_title?: string | null
          recipient_address?: string | null
          recipient_country?: string | null
          recipient_entity_class?: string | null
          recipient_name?: string | null
          recipient_tax_id?: string | null
          recipient_type?: string
          rendered_document?: string | null
          signatory_authority_attested?: boolean
          signatory_name?: string | null
          signed_at?: string | null
          signed_off_site?: boolean
          updates_committed_at?: string | null
          version?: number | null
        }
        Relationships: [
          {
            foreignKeyName: 'grant_agreements_approved_by_fkey'
            columns: ['approved_by']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'grant_agreements_project_id_fkey'
            columns: ['project_id']
            isOneToOne: true
            referencedRelation: 'projects'
            referencedColumns: ['id']
          },
        ]
      }
      grant_agreements_superseded: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          completed_at: string | null
          foreign_no_tin: boolean | null
          lobbying_clause_excluded: boolean | null
          org_agreement_version: number | null
          project_description: Json | null
          project_id: string | null
          project_title: string | null
          recipient_address: string | null
          recipient_country: string | null
          recipient_entity_class: string | null
          recipient_name: string | null
          recipient_tax_id: string | null
          recipient_type: string | null
          rendered_document: string | null
          signatory_authority_attested: boolean | null
          signatory_name: string | null
          signed_at: string | null
          signed_off_site: boolean | null
          superseded_at: string | null
          version: number | null
        }
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          completed_at?: string | null
          foreign_no_tin?: boolean | null
          lobbying_clause_excluded?: boolean | null
          org_agreement_version?: number | null
          project_description?: Json | null
          project_id?: string | null
          project_title?: string | null
          recipient_address?: string | null
          recipient_country?: string | null
          recipient_entity_class?: string | null
          recipient_name?: string | null
          recipient_tax_id?: string | null
          recipient_type?: string | null
          rendered_document?: string | null
          signatory_authority_attested?: boolean | null
          signatory_name?: string | null
          signed_at?: string | null
          signed_off_site?: boolean | null
          superseded_at?: string | null
          version?: number | null
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          completed_at?: string | null
          foreign_no_tin?: boolean | null
          lobbying_clause_excluded?: boolean | null
          org_agreement_version?: number | null
          project_description?: Json | null
          project_id?: string | null
          project_title?: string | null
          recipient_address?: string | null
          recipient_country?: string | null
          recipient_entity_class?: string | null
          recipient_name?: string | null
          recipient_tax_id?: string | null
          recipient_type?: string | null
          rendered_document?: string | null
          signatory_authority_attested?: boolean | null
          signatory_name?: string | null
          signed_at?: string | null
          signed_off_site?: boolean | null
          superseded_at?: string | null
          version?: number | null
        }
        Relationships: []
      }
      held_comment_content: {
        Row: {
          comment_id: string
          content: Json
          created_at: string
        }
        Insert: {
          comment_id: string
          content: Json
          created_at?: string
        }
        Update: {
          comment_id?: string
          content?: Json
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'held_comment_content_comment_id_fkey'
            columns: ['comment_id']
            isOneToOne: true
            referencedRelation: 'comments'
            referencedColumns: ['id']
          },
        ]
      }
      notification_email: {
        Row: {
          choice: string
          profile_id: string
          updated_at: string
        }
        Insert: {
          choice: string
          profile_id: string
          updated_at?: string
        }
        Update: {
          choice?: string
          profile_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'notification_email_profile_id_fkey'
            columns: ['profile_id']
            isOneToOne: true
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
        ]
      }
      notifications: {
        Row: {
          actor_id: string | null
          amount: number | null
          bid_id: string | null
          comment_id: string | null
          created_at: string
          email_attempts: number
          email_claimed_at: string | null
          email_status: string
          emailed_at: string | null
          id: string
          last_error: string | null
          project_id: string | null
          read_at: string | null
          reason: string
          recipient_id: string
          saved_search_id: string | null
          txn_id: string | null
          withdrawal_request_id: string | null
        }
        Insert: {
          actor_id?: string | null
          amount?: number | null
          bid_id?: string | null
          comment_id?: string | null
          created_at?: string
          email_attempts?: number
          email_claimed_at?: string | null
          email_status?: string
          emailed_at?: string | null
          id?: string
          last_error?: string | null
          project_id?: string | null
          read_at?: string | null
          reason: string
          recipient_id: string
          saved_search_id?: string | null
          txn_id?: string | null
          withdrawal_request_id?: string | null
        }
        Update: {
          actor_id?: string | null
          amount?: number | null
          bid_id?: string | null
          comment_id?: string | null
          created_at?: string
          email_attempts?: number
          email_claimed_at?: string | null
          email_status?: string
          emailed_at?: string | null
          id?: string
          last_error?: string | null
          project_id?: string | null
          read_at?: string | null
          reason?: string
          recipient_id?: string
          saved_search_id?: string | null
          txn_id?: string | null
          withdrawal_request_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: 'notifications_actor_id_fkey'
            columns: ['actor_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'notifications_bid_id_fkey'
            columns: ['bid_id']
            isOneToOne: false
            referencedRelation: 'bids'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'notifications_comment_id_fkey'
            columns: ['comment_id']
            isOneToOne: false
            referencedRelation: 'comments'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'notifications_project_id_fkey'
            columns: ['project_id']
            isOneToOne: false
            referencedRelation: 'projects'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'notifications_recipient_id_fkey'
            columns: ['recipient_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'notifications_saved_search_id_fkey'
            columns: ['saved_search_id']
            isOneToOne: false
            referencedRelation: 'saved_searches'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'notifications_txn_id_fkey'
            columns: ['txn_id']
            isOneToOne: false
            referencedRelation: 'txns'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'notifications_withdrawal_request_id_fkey'
            columns: ['withdrawal_request_id']
            isOneToOne: false
            referencedRelation: 'withdrawal_requests'
            referencedColumns: ['id']
          },
        ]
      }
      org_projects: {
        Row: {
          created_at: string
          org_id: string
          project_id: string
        }
        Insert: {
          created_at?: string
          org_id: string
          project_id: string
        }
        Update: {
          created_at?: string
          org_id?: string
          project_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'org_projects_org_id_fkey'
            columns: ['org_id']
            isOneToOne: false
            referencedRelation: 'orgs'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'org_projects_project_id_fkey'
            columns: ['project_id']
            isOneToOne: true
            referencedRelation: 'projects'
            referencedColumns: ['id']
          },
        ]
      }
      orgs: {
        Row: {
          about: Json | null
          cause: string | null
          city: string | null
          country: string | null
          created_at: string
          donation_url: string | null
          ein: string | null
          focus: string[]
          founded_year: number | null
          hidden: boolean
          id: string
          legal_name: string | null
          legal_structure: string | null
          logo_url: string | null
          name: string
          slug: string
          sources: string[]
          summary: string | null
          trace_slug: string | null
          updated_at: string
          us_state: string | null
          website: string | null
        }
        Insert: {
          about?: Json | null
          cause?: string | null
          city?: string | null
          country?: string | null
          created_at?: string
          donation_url?: string | null
          ein?: string | null
          focus?: string[]
          founded_year?: number | null
          hidden?: boolean
          id?: string
          legal_name?: string | null
          legal_structure?: string | null
          logo_url?: string | null
          name: string
          slug: string
          sources?: string[]
          summary?: string | null
          trace_slug?: string | null
          updated_at?: string
          us_state?: string | null
          website?: string | null
        }
        Update: {
          about?: Json | null
          cause?: string | null
          city?: string | null
          country?: string | null
          created_at?: string
          donation_url?: string | null
          ein?: string | null
          focus?: string[]
          founded_year?: number | null
          hidden?: boolean
          id?: string
          legal_name?: string | null
          legal_structure?: string | null
          logo_url?: string | null
          name?: string
          slug?: string
          sources?: string[]
          summary?: string | null
          trace_slug?: string | null
          updated_at?: string
          us_state?: string | null
          website?: string | null
        }
        Relationships: []
      }
      profile_follows: {
        Row: {
          created_at: string
          followed_id: string
          follower_id: string
        }
        Insert: {
          created_at?: string
          followed_id: string
          follower_id: string
        }
        Update: {
          created_at?: string
          followed_id?: string
          follower_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'profile_follows_followed_id_fkey'
            columns: ['followed_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'profile_follows_follower_id_fkey'
            columns: ['follower_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
        ]
      }
      profile_roles: {
        Row: {
          donor: boolean
          id: string
          insider: boolean
          organizer: string | null
          scholar: string | null
          senior: string | null
          volunteer: string | null
          worker: string | null
        }
        Insert: {
          donor?: boolean
          id: string
          insider?: boolean
          organizer?: string | null
          scholar?: string | null
          senior?: string | null
          volunteer?: string | null
          worker?: string | null
        }
        Update: {
          donor?: boolean
          id?: string
          insider?: boolean
          organizer?: string | null
          scholar?: string | null
          senior?: string | null
          volunteer?: string | null
          worker?: string | null
        }
        Relationships: [
          {
            foreignKeyName: 'profile_roles_id_fkey'
            columns: ['id']
            isOneToOne: true
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
        ]
      }
      profile_roles_2024: {
        Row: {
          donor: boolean | null
          id: string
          insider: boolean | null
          organizer: string | null
          scholar: string | null
          senior: string | null
          volunteer: string | null
          worker: string | null
        }
        Insert: {
          donor?: boolean | null
          id: string
          insider?: boolean | null
          organizer?: string | null
          scholar?: string | null
          senior?: string | null
          volunteer?: string | null
          worker?: string | null
        }
        Update: {
          donor?: boolean | null
          id?: string
          insider?: boolean | null
          organizer?: string | null
          scholar?: string | null
          senior?: string | null
          volunteer?: string | null
          worker?: string | null
        }
        Relationships: []
      }
      profile_trust: {
        Row: {
          created_at: string
          trusted_id: string
          truster_id: string
          weight: number
        }
        Insert: {
          created_at?: string
          trusted_id: string
          truster_id: string
          weight?: number
        }
        Update: {
          created_at?: string
          trusted_id?: string
          truster_id?: string
          weight?: number
        }
        Relationships: [
          {
            foreignKeyName: 'profile_trust_trusted_id_fkey'
            columns: ['trusted_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'profile_trust_truster_id_fkey'
            columns: ['truster_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
        ]
      }
      profiles: {
        Row: {
          accreditation_status: boolean
          avatar_url: string | null
          bio: string
          created_at: string
          full_name: string
          id: string
          karma: number
          karma_breakdown: Json | null
          karma_updated_at: string | null
          long_description: Json | null
          mercury_recipient_id: string | null
          regranter_status: boolean
          stripe_connect_id: string | null
          type: Database['public']['Enums']['profile_type']
          username: string
          website: string | null
          id_text: string | null
        }
        Insert: {
          accreditation_status?: boolean
          avatar_url?: string | null
          bio?: string
          created_at?: string
          full_name?: string
          id?: string
          karma?: number
          karma_breakdown?: Json | null
          karma_updated_at?: string | null
          long_description?: Json | null
          mercury_recipient_id?: string | null
          regranter_status?: boolean
          stripe_connect_id?: string | null
          type?: Database['public']['Enums']['profile_type']
          username: string
          website?: string | null
        }
        Update: {
          accreditation_status?: boolean
          avatar_url?: string | null
          bio?: string
          created_at?: string
          full_name?: string
          id?: string
          karma?: number
          karma_breakdown?: Json | null
          karma_updated_at?: string | null
          long_description?: Json | null
          mercury_recipient_id?: string | null
          regranter_status?: boolean
          stripe_connect_id?: string | null
          type?: Database['public']['Enums']['profile_type']
          username?: string
          website?: string | null
        }
        Relationships: []
      }
      project_ai_evals: {
        Row: {
          content_hash: string
          cost_usd: number | null
          created_at: string
          error: string | null
          id: string
          model: string
          opinion: string | null
          outcome_leaked: boolean | null
          p_min_funding: number | null
          project_id: string
          project_stage: string
          prompt_version: string
          raw: Json | null
          score: number | null
        }
        Insert: {
          content_hash: string
          cost_usd?: number | null
          created_at?: string
          error?: string | null
          id?: string
          model: string
          opinion?: string | null
          outcome_leaked?: boolean | null
          p_min_funding?: number | null
          project_id: string
          project_stage: string
          prompt_version: string
          raw?: Json | null
          score?: number | null
        }
        Update: {
          content_hash?: string
          cost_usd?: number | null
          created_at?: string
          error?: string | null
          id?: string
          model?: string
          opinion?: string | null
          outcome_leaked?: boolean | null
          p_min_funding?: number | null
          project_id?: string
          project_stage?: string
          prompt_version?: string
          raw?: Json | null
          score?: number | null
        }
        Relationships: [
          {
            foreignKeyName: 'project_ai_evals_project_id_fkey'
            columns: ['project_id']
            isOneToOne: false
            referencedRelation: 'projects'
            referencedColumns: ['id']
          },
        ]
      }
      project_autograntor_evals: {
        Row: {
          created_at: string
          id: string
          ledger_csv: string
          milestones_version: string
          models: string
          project_content_hash: string
          project_id: string
          prompt_version: string
          report_md: string
          results: Json
        }
        Insert: {
          created_at?: string
          id?: string
          ledger_csv: string
          milestones_version: string
          models: string
          project_content_hash: string
          project_id: string
          prompt_version: string
          report_md: string
          results: Json
        }
        Update: {
          created_at?: string
          id?: string
          ledger_csv?: string
          milestones_version?: string
          models?: string
          project_content_hash?: string
          project_id?: string
          prompt_version?: string
          report_md?: string
          results?: Json
        }
        Relationships: [
          {
            foreignKeyName: 'project_autograntor_evals_project_id_fkey'
            columns: ['project_id']
            isOneToOne: false
            referencedRelation: 'projects'
            referencedColumns: ['id']
          },
        ]
      }
      project_causes: {
        Row: {
          application_stage: Database['public']['Enums']['project_stage'] | null
          cause_slug: string
          project_id: string
        }
        Insert: {
          application_stage?: Database['public']['Enums']['project_stage'] | null
          cause_slug: string
          project_id: string
        }
        Update: {
          application_stage?: Database['public']['Enums']['project_stage'] | null
          cause_slug?: string
          project_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'project_causes_cause_slug_fkey'
            columns: ['cause_slug']
            isOneToOne: false
            referencedRelation: 'causes'
            referencedColumns: ['slug']
          },
          {
            foreignKeyName: 'project_causes_project_id_fkey'
            columns: ['project_id']
            isOneToOne: false
            referencedRelation: 'projects'
            referencedColumns: ['id']
          },
        ]
      }
      project_embeddings: {
        Row: {
          created_at: string | null
          embedding: string
          id: string
          model_dimension: number
          model_name: string
          project_id: string
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          embedding: string
          id?: string
          model_dimension?: number
          model_name?: string
          project_id: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          embedding?: string
          id?: string
          model_dimension?: number
          model_name?: string
          project_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: 'project_embeddings_project_id_fkey'
            columns: ['project_id']
            isOneToOne: true
            referencedRelation: 'projects'
            referencedColumns: ['id']
          },
        ]
      }
      project_evals: {
        Row: {
          confidence: number
          created_at: string
          evaluator_id: string
          id: string
          project_id: string
          score: number
        }
        Insert: {
          confidence?: number
          created_at?: string
          evaluator_id: string
          id?: string
          project_id: string
          score?: number
        }
        Update: {
          confidence?: number
          created_at?: string
          evaluator_id?: string
          id?: string
          project_id?: string
          score?: number
        }
        Relationships: [
          {
            foreignKeyName: 'project_evals_evaluator_id_fkey'
            columns: ['evaluator_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'project_evals_project_id_fkey'
            columns: ['project_id']
            isOneToOne: false
            referencedRelation: 'projects'
            referencedColumns: ['id']
          },
        ]
      }
      project_follows: {
        Row: {
          follower_id: string
          project_id: string
        }
        Insert: {
          follower_id?: string
          project_id: string
        }
        Update: {
          follower_id?: string
          project_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'project_follows_follower_id_fkey'
            columns: ['follower_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'project_follows_project_id_fkey'
            columns: ['project_id']
            isOneToOne: false
            referencedRelation: 'projects'
            referencedColumns: ['id']
          },
        ]
      }
      project_scores: {
        Row: {
          content_hash: string | null
          is_spam: boolean | null
          pangram_fraction_ai: number | null
          pangram_fraction_ai_assisted: number | null
          pangram_raw: Json | null
          project_id: string
          quality_raw: Json | null
          quality_score: number | null
          scored_at: string
          spam_reason: string | null
        }
        Insert: {
          content_hash?: string | null
          is_spam?: boolean | null
          pangram_fraction_ai?: number | null
          pangram_fraction_ai_assisted?: number | null
          pangram_raw?: Json | null
          project_id: string
          quality_raw?: Json | null
          quality_score?: number | null
          scored_at?: string
          spam_reason?: string | null
        }
        Update: {
          content_hash?: string | null
          is_spam?: boolean | null
          pangram_fraction_ai?: number | null
          pangram_fraction_ai_assisted?: number | null
          pangram_raw?: Json | null
          project_id?: string
          quality_raw?: Json | null
          quality_score?: number | null
          scored_at?: string
          spam_reason?: string | null
        }
        Relationships: [
          {
            foreignKeyName: 'project_scores_project_id_fkey'
            columns: ['project_id']
            isOneToOne: true
            referencedRelation: 'projects'
            referencedColumns: ['id']
          },
        ]
      }
      project_transfers: {
        Row: {
          created_at: string
          id: string
          project_id: string
          recipient_email: string
          recipient_name: string
          transferred: boolean
        }
        Insert: {
          created_at?: string
          id?: string
          project_id: string
          recipient_email: string
          recipient_name?: string
          transferred?: boolean
        }
        Update: {
          created_at?: string
          id?: string
          project_id?: string
          recipient_email?: string
          recipient_name?: string
          transferred?: boolean
        }
        Relationships: [
          {
            foreignKeyName: 'project_transfers_project_id_fkey'
            columns: ['project_id']
            isOneToOne: false
            referencedRelation: 'projects'
            referencedColumns: ['id']
          },
        ]
      }
      project_votes: {
        Row: {
          id: number
          magnitude: number
          project_id: string
          voter_id: string
        }
        Insert: {
          id?: number
          magnitude?: number
          project_id: string
          voter_id: string
        }
        Update: {
          id?: number
          magnitude?: number
          project_id?: string
          voter_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'project_votes_project_id_fkey'
            columns: ['project_id']
            isOneToOne: false
            referencedRelation: 'projects'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'project_votes_voter_id_fkey'
            columns: ['voter_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
        ]
      }
      projects: {
        Row: {
          ai_fraction: number | null
          alerts_paused: boolean
          amm_shares: number | null
          approved: boolean | null
          auction_close: string | null
          blurb: string | null
          created_at: string
          creator: string
          description: Json | null
          external_link: string | null
          founder_shares: number
          funding_goal: number
          id: string
          karma: number
          karma_breakdown: Json | null
          karma_updated_at: string | null
          lobbying: boolean
          location_description: string | null
          markets: Json | null
          min_funding: number
          public_benefit: string | null
          quality_score: number | null
          report_overdue_at: string | null
          round: string
          signed_agreement: boolean
          slug: string
          stage: Database['public']['Enums']['project_stage']
          title: string
          type: Database['public']['Enums']['project_type']
          update_followup_at: string | null
          update_interval_months: number
          updates_optional: boolean
        }
        Insert: {
          ai_fraction?: number | null
          alerts_paused?: boolean
          amm_shares?: number | null
          approved?: boolean | null
          auction_close?: string | null
          blurb?: string | null
          created_at?: string
          creator: string
          description?: Json | null
          external_link?: string | null
          founder_shares: number
          funding_goal?: number
          id?: string
          karma?: number
          karma_breakdown?: Json | null
          karma_updated_at?: string | null
          lobbying?: boolean
          location_description?: string | null
          markets?: Json | null
          min_funding: number
          public_benefit?: string | null
          quality_score?: number | null
          report_overdue_at?: string | null
          round: string
          signed_agreement?: boolean
          slug?: string
          stage?: Database['public']['Enums']['project_stage']
          title?: string
          type?: Database['public']['Enums']['project_type']
          update_followup_at?: string | null
          update_interval_months?: number
          updates_optional?: boolean
        }
        Update: {
          ai_fraction?: number | null
          alerts_paused?: boolean
          amm_shares?: number | null
          approved?: boolean | null
          auction_close?: string | null
          blurb?: string | null
          created_at?: string
          creator?: string
          description?: Json | null
          external_link?: string | null
          founder_shares?: number
          funding_goal?: number
          id?: string
          karma?: number
          karma_breakdown?: Json | null
          karma_updated_at?: string | null
          lobbying?: boolean
          location_description?: string | null
          markets?: Json | null
          min_funding?: number
          public_benefit?: string | null
          quality_score?: number | null
          report_overdue_at?: string | null
          round?: string
          signed_agreement?: boolean
          slug?: string
          stage?: Database['public']['Enums']['project_stage']
          title?: string
          type?: Database['public']['Enums']['project_type']
          update_followup_at?: string | null
          update_interval_months?: number
          updates_optional?: boolean
        }
        Relationships: [
          {
            foreignKeyName: 'projects_creator_fkey'
            columns: ['creator']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'projects_round_fkey'
            columns: ['round']
            isOneToOne: false
            referencedRelation: 'rounds'
            referencedColumns: ['title']
          },
        ]
      }
      rounds: {
        Row: {
          auction_close_date: string | null
          description: Json | null
          eval_date: string | null
          header_image_url: string | null
          proposal_due_date: string | null
          retro_pool: number | null
          slug: string
          subtitle: string | null
          title: string
        }
        Insert: {
          auction_close_date?: string | null
          description?: Json | null
          eval_date?: string | null
          header_image_url?: string | null
          proposal_due_date?: string | null
          retro_pool?: number | null
          slug: string
          subtitle?: string | null
          title: string
        }
        Update: {
          auction_close_date?: string | null
          description?: Json | null
          eval_date?: string | null
          header_image_url?: string | null
          proposal_due_date?: string | null
          retro_pool?: number | null
          slug?: string
          subtitle?: string | null
          title?: string
        }
        Relationships: []
      }
      saved_searches: {
        Row: {
          created_at: string
          id: string
          name: string
          owner_id: string
          query: string
        }
        Insert: {
          created_at?: string
          id?: string
          name: string
          owner_id: string
          query: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          owner_id?: string
          query?: string
        }
        Relationships: [
          {
            foreignKeyName: 'saved_searches_owner_id_fkey'
            columns: ['owner_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
        ]
      }
      stripe_txns: {
        Row: {
          amount: number
          created_at: string
          customer_id: string
          id: string
          session_id: string
          txn_id: string
        }
        Insert: {
          amount: number
          created_at?: string
          customer_id: string
          id?: string
          session_id: string
          txn_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          customer_id?: string
          id?: string
          session_id?: string
          txn_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'stripe_txns_customer_id_fkey'
            columns: ['customer_id']
            isOneToOne: false
            referencedRelation: 'users'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'stripe_txns_txn_id_fkey'
            columns: ['txn_id']
            isOneToOne: false
            referencedRelation: 'txns'
            referencedColumns: ['id']
          },
        ]
      }
      txns: {
        Row: {
          actor_id: string | null
          amount: number
          bundle: string | null
          created_at: string
          from_id: string | null
          id: string
          project: string | null
          to_id: string
          token: string
          type: Database['public']['Enums']['txn_type'] | null
        }
        Insert: {
          actor_id?: string | null
          amount: number
          bundle?: string | null
          created_at?: string
          from_id?: string | null
          id?: string
          project?: string | null
          to_id: string
          token: string
          type?: Database['public']['Enums']['txn_type'] | null
        }
        Update: {
          actor_id?: string | null
          amount?: number
          bundle?: string | null
          created_at?: string
          from_id?: string | null
          id?: string
          project?: string | null
          to_id?: string
          token?: string
          type?: Database['public']['Enums']['txn_type'] | null
        }
        Relationships: [
          {
            foreignKeyName: 'txns_from_id_fkey'
            columns: ['from_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'txns_project_fkey'
            columns: ['project']
            isOneToOne: false
            referencedRelation: 'projects'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'txns_to_id_fkey'
            columns: ['to_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
        ]
      }
      update_reminders: {
        Row: {
          due_on: string
          id: number
          project_id: string
          sent_at: string
          step: number
        }
        Insert: {
          due_on: string
          id?: never
          project_id: string
          sent_at?: string
          step: number
        }
        Update: {
          due_on?: string
          id?: never
          project_id?: string
          sent_at?: string
          step?: number
        }
        Relationships: [
          {
            foreignKeyName: 'update_reminders_project_id_fkey'
            columns: ['project_id']
            isOneToOne: false
            referencedRelation: 'projects'
            referencedColumns: ['id']
          },
        ]
      }
      withdrawal_requests: {
        Row: {
          amount: number
          failure_reason: string | null
          feedback: string | null
          id: string
          idempotency_key: string
          last_nudged_at: string | null
          mercury_invite_id: string | null
          mercury_onboarding_url: string | null
          mercury_recipient_id: string | null
          mercury_request_id: string | null
          mercury_transaction_id: string | null
          payment_method: string
          profile_id: string
          requested_at: string
          sent_at: string | null
          status: string
          submitted_at: string | null
          sync_failures: number
          txn_id: string | null
          updated_at: string
        }
        Insert: {
          amount: number
          failure_reason?: string | null
          feedback?: string | null
          id?: string
          idempotency_key?: string
          last_nudged_at?: string | null
          mercury_invite_id?: string | null
          mercury_onboarding_url?: string | null
          mercury_recipient_id?: string | null
          mercury_request_id?: string | null
          mercury_transaction_id?: string | null
          payment_method: string
          profile_id: string
          requested_at?: string
          sent_at?: string | null
          status?: string
          submitted_at?: string | null
          sync_failures?: number
          txn_id?: string | null
          updated_at?: string
        }
        Update: {
          amount?: number
          failure_reason?: string | null
          feedback?: string | null
          id?: string
          idempotency_key?: string
          last_nudged_at?: string | null
          mercury_invite_id?: string | null
          mercury_onboarding_url?: string | null
          mercury_recipient_id?: string | null
          mercury_request_id?: string | null
          mercury_transaction_id?: string | null
          payment_method?: string
          profile_id?: string
          requested_at?: string
          sent_at?: string | null
          status?: string
          submitted_at?: string | null
          sync_failures?: number
          txn_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'withdrawal_requests_profile_id_fkey'
            columns: ['profile_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'withdrawal_requests_txn_id_fkey'
            columns: ['txn_id']
            isOneToOne: false
            referencedRelation: 'txns'
            referencedColumns: ['id']
          },
        ]
      }
    }
    Views: {
      users: {
        Row: {
          email: string | null
          id: string | null
        }
        Insert: {
          email?: string | null
          id?: string | null
        }
        Update: {
          email?: string | null
          id?: string | null
        }
        Relationships: []
      }
    }
    Functions: {
      claim_fund_allowance: {
        Args: {
          p_amount: number
          p_cap: number
          p_details: Json
          p_fund_id: string
          p_reason: string
          p_user_id: string
        }
        Returns: Database['public']['Tables']['fund_allowances']['Row']
      }
      update_fund_allowance: {
        Args: {
          p_amount: number
          p_cap: number
          p_details: Json
          p_fund_id: string
          p_reason: string
          p_user_id: string
        }
        Returns: Database['public']['Tables']['fund_allowances']['Row']
      }
      _transfer_project:
        | {
            Args: {
              amount: number
              from_id: string
              project_id: string
              to_id: string
              transfer_id: string
            }
            Returns: undefined
          }
        | {
            Args: {
              amount: number
              donor_comment_id?: string
              from_id: string
              project_id: string
              to_id: string
              transfer_id: string
              txn_id: string
            }
            Returns: undefined
          }
        | {
            Args: { project_id: string; to_id: string; transfer_id: string }
            Returns: undefined
          }
      activate_cert: {
        Args: { project_creator: string; project_id: string }
        Returns: undefined
      }
      activate_grant: {
        Args: { project_creator: string; project_id: string }
        Returns: undefined
      }
      activate_proposal: {
        Args: { offers: Json; project_id: string }
        Returns: undefined
      }
      add_tags: { Args: never; Returns: undefined }
      add_topics: { Args: never; Returns: undefined }
      adjust_comment_karma: {
        Args: {
          p_comment_delta: number
          p_comment_id: string
          p_profile_delta: number
          p_profile_id: string
        }
        Returns: undefined
      }
      adjust_karma: {
        Args: {
          profile_delta: number
          profile_id: string
          project_delta: number
          project_id: string
        }
        Returns: undefined
      }
      apply_comment_karma: { Args: { comment_rows: Json }; Returns: undefined }
      apply_karma: {
        Args: { profile_rows: Json; project_rows: Json }
        Returns: undefined
      }
      claim_notification_emails: {
        Args: { p_comment_id?: string; p_limit?: number; p_min_age?: string }
        Returns: {
          actor_id: string | null
          amount: number | null
          bid_id: string | null
          comment_id: string | null
          created_at: string
          email_attempts: number
          email_claimed_at: string | null
          email_status: string
          emailed_at: string | null
          id: string
          last_error: string | null
          project_id: string | null
          read_at: string | null
          reason: string
          recipient_id: string
          saved_search_id: string | null
          txn_id: string | null
          withdrawal_request_id: string | null
        }[]
        SetofOptions: {
          from: '*'
          to: 'notifications'
          isOneToOne: false
          isSetofReturn: true
        }
      }
      create_transfer_grant_v2: {
        Args: {
          grant_amount: number
          project: Database['public']['CompositeTypes']['project_row']
          project_transfer: Database['public']['CompositeTypes']['transfer_row']
        }
        Returns: undefined
      }
      credit_stripe_checkout: {
        Args: {
          p_amount: number
          p_bank_id: string
          p_pass_funds_to?: string
          p_session_id: string
          p_txn_id: string
          p_user_id: string
        }
        Returns: boolean
      }
      execute_grant_verdict_v2: {
        Args: {
          admin_id: string
          approved: boolean
          project_id: string
          public_benefit?: string
        }
        Returns: undefined
      }
      execute_readonly_sql: {
        Args: { max_rows?: number; query: string }
        Returns: Json
      }
      find_similar_projects: {
        Args: { match_count?: number; project_id: string }
        Returns: {
          blurb: string
          id: string
          similarity: number
          slug: string
          title: string
        }[]
      }
      follow_project: {
        Args: { follower_id: string; project_id: string }
        Returns: undefined
      }
      give_grant_v2: {
        Args: {
          donation: Database['public']['CompositeTypes']['bid_row']
          project: Database['public']['CompositeTypes']['project_row']
        }
        Returns: undefined
      }
      get_activity: {
        Args: { p_period?: string }
        Returns: {
          kind: string
          new_writers: number
          period: string
          writers: number
        }[]
      }
      get_retention: {
        Args: never
        Returns: {
          cohort: string
          months_later: number
          people: number
        }[]
      }
      id_text: {
        Args: { '': Database['public']['Tables']['profiles']['Row'] }
        Returns: {
          error: true
        } & 'the function public.id_text with parameter or with a single unnamed json/jsonb parameter, but no matches were found in the schema cache'
      }
      is_held: { Args: { uid: string }; Returns: boolean }
      network_activity: {
        Args: never
        Returns: {
          at: string
          kind: string
          name: string
          project_id: string
        }[]
      }
      reject_grant: { Args: { project_id: string }; Returns: undefined }
      reject_proposal: { Args: { project_id: string }; Returns: undefined }
      search_projects_by_embedding: {
        Args: {
          include_hidden?: boolean
          match_count?: number
          query_embedding: string
        }
        Returns: {
          blurb: string
          id: string
          similarity: number
          slug: string
          stage: Database['public']['Enums']['project_stage']
          title: string
        }[]
      }
      tip_comment: {
        Args: {
          p_amount: number
          p_comment_id: string
          p_reaction: string
          p_tipper: string
        }
        Returns: string
      }
      toggle_follow: {
        Args: { follower_id: string; project_id: string }
        Returns: undefined
      }
      transfer_project:
        | {
            Args: {
              amount: number
              from_id: string
              project_id: string
              to_id: string
              transfer_id: string
            }
            Returns: undefined
          }
        | {
            Args: {
              amount: number
              donor_comment_id: string
              from_id: string
              project_id: string
              to_id: string
              transfer_id: string
              txn_id?: string
            }
            Returns: undefined
          }
        | {
            Args: {
              amount: number
              donor_notes: Json
              from_id: string
              project_id: string
              to_id: string
              transfer_id: string
            }
            Returns: undefined
          }
      unfollow_project: {
        Args: { follower_id: string; project_id: string }
        Returns: undefined
      }
    }
    Enums: {
      bid_status: 'deleted' | 'pending' | 'accepted' | 'declined'
      bid_type: 'buy' | 'sell' | 'donate' | 'assurance buy' | 'assurance sell'
      comment_type: 'progress update' | 'final report' | 'grant rationale' | 'admin note'
      profile_type: 'individual' | 'org' | 'fund' | 'amm'
      project_stage: 'active' | 'proposal' | 'not funded' | 'complete' | 'hidden' | 'draft'
      project_type: 'grant' | 'cert' | 'dummy'
      txn_type:
        | 'profile donation'
        | 'project donation'
        | 'user to user trade'
        | 'user to amm trade'
        | 'withdraw'
        | 'deposit'
        | 'cash to charity transfer'
        | 'inject amm liquidity'
        | 'mint cert'
        | 'mana deposit'
        | 'tip'
        | 'return bank funds'
        | 'fee'
    }
    CompositeTypes: {
      bid_row: {
        project: string | null
        amount: number | null
        bidder: string | null
      }
      comment_row: {
        id: string | null
        project: string | null
        commenter: string | null
        content: Json | null
      }
      comment_row_txnless: {
        id: string | null
        project: string | null
        commenter: string | null
        content: Json | null
      }
      project_row: {
        id: string | null
        creator: string | null
        title: string | null
        blurb: string | null
        description: Json | null
        min_funding: number | null
        funding_goal: number | null
        founder_shares: number | null
        type: Database['public']['Enums']['project_type'] | null
        stage: Database['public']['Enums']['project_stage'] | null
        round: string | null
        slug: string | null
        location_description: string | null
        lobbying: boolean | null
      }
      transfer_row: {
        recipient_email: string | null
        recipient_name: string | null
        project_id: string | null
      }
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, 'public'>]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    ? (DefaultSchema['Tables'] & DefaultSchema['Views'])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema['Tables']
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema['Tables']
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema['Enums']
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums']
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums'][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema['Enums']
    ? DefaultSchema['Enums'][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema['CompositeTypes']
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes']
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes'][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema['CompositeTypes']
    ? DefaultSchema['CompositeTypes'][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      bid_status: ['deleted', 'pending', 'accepted', 'declined'],
      bid_type: ['buy', 'sell', 'donate', 'assurance buy', 'assurance sell'],
      comment_type: ['progress update', 'final report', 'grant rationale', 'admin note'],
      profile_type: ['individual', 'org', 'fund', 'amm'],
      project_stage: ['active', 'proposal', 'not funded', 'complete', 'hidden', 'draft'],
      project_type: ['grant', 'cert', 'dummy'],
      txn_type: [
        'profile donation',
        'project donation',
        'user to user trade',
        'user to amm trade',
        'withdraw',
        'deposit',
        'cash to charity transfer',
        'inject amm liquidity',
        'mint cert',
        'mana deposit',
        'tip',
        'return bank funds',
        'fee',
      ],
    },
  },
} as const
