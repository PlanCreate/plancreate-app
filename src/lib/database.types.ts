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
    PostgrestVersion: "17.2"
  }
  public: {
    Tables: {
      away: {
        Row: {
          ends: string
          id: string
          member_id: string
          note: string
          org_id: string
          starts: string
        }
        ComputedFields: never
        Insert: {
          ends: string
          id?: string
          member_id: string
          note?: string
          org_id: string
          starts: string
        }
        Update: {
          ends?: string
          id?: string
          member_id?: string
          note?: string
          org_id?: string
          starts?: string
        }
        Relationships: [
          {
            foreignKeyName: "away_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "away_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "orgs"
            referencedColumns: ["id"]
          },
        ]
      }
      campaigns: {
        Row: {
          audience: string
          contact: string
          created_at: string
          credits_granted: number
          credits_needed: number
          event_date: string
          extra: string | null
          id: string
          lead_member_id: string | null
          message: string
          ministry_id: string
          org_id: string
          requested_by: string | null
          requested_on: string
          rush: boolean
          temp_lead_member_id: string | null
          title: string
          where_text: string
        }
        ComputedFields: never
        Insert: {
          audience?: string
          contact?: string
          created_at?: string
          credits_granted?: number
          credits_needed?: number
          event_date: string
          extra?: string | null
          id?: string
          lead_member_id?: string | null
          message?: string
          ministry_id: string
          org_id: string
          requested_by?: string | null
          requested_on?: string
          rush?: boolean
          temp_lead_member_id?: string | null
          title: string
          where_text?: string
        }
        Update: {
          audience?: string
          contact?: string
          created_at?: string
          credits_granted?: number
          credits_needed?: number
          event_date?: string
          extra?: string | null
          id?: string
          lead_member_id?: string | null
          message?: string
          ministry_id?: string
          org_id?: string
          requested_by?: string | null
          requested_on?: string
          rush?: boolean
          temp_lead_member_id?: string | null
          title?: string
          where_text?: string
        }
        Relationships: [
          {
            foreignKeyName: "campaigns_lead_member_id_fkey"
            columns: ["lead_member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "campaigns_ministry_id_fkey"
            columns: ["ministry_id"]
            isOneToOne: false
            referencedRelation: "ministries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "campaigns_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "orgs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "campaigns_requested_by_fkey"
            columns: ["requested_by"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "campaigns_temp_lead_member_id_fkey"
            columns: ["temp_lead_member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      credit_adjustments: {
        Row: {
          amount: number
          created_at: string
          created_by: string | null
          id: string
          ministry_id: string
          note: string
          on_date: string
          org_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          created_by?: string | null
          id?: string
          ministry_id: string
          note?: string
          on_date?: string
          org_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          created_by?: string | null
          id?: string
          ministry_id?: string
          note?: string
          on_date?: string
          org_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "credit_adjustments_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "credit_adjustments_ministry_id_fkey"
            columns: ["ministry_id"]
            isOneToOne: false
            referencedRelation: "ministries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "credit_adjustments_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "orgs"
            referencedColumns: ["id"]
          },
        ]
      }
      designs: {
        Row: {
          air_dates: string[]
          answer: string
          campaign_id: string
          cost: number
          created_at: string
          designer_member_id: string | null
          format_id: string | null
          id: string
          name: string
          org_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          air_dates?: string[]
          answer?: string
          campaign_id: string
          cost?: number
          created_at?: string
          designer_member_id?: string | null
          format_id?: string | null
          id?: string
          name: string
          org_id: string
          status?: string
        }
        Update: {
          air_dates?: string[]
          answer?: string
          campaign_id?: string
          cost?: number
          created_at?: string
          designer_member_id?: string | null
          format_id?: string | null
          id?: string
          name?: string
          org_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "designs_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "designs_designer_member_id_fkey"
            columns: ["designer_member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "designs_format_id_fkey"
            columns: ["format_id"]
            isOneToOne: false
            referencedRelation: "formats"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "designs_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "orgs"
            referencedColumns: ["id"]
          },
        ]
      }
      format_deadlines: {
        Row: {
          days_before: number
          format_id: string
          id: string
          items: string[]
          name: string
          org_id: string
          sort: number
        }
        ComputedFields: never
        Insert: {
          days_before: number
          format_id: string
          id?: string
          items?: string[]
          name: string
          org_id: string
          sort?: number
        }
        Update: {
          days_before?: number
          format_id?: string
          id?: string
          items?: string[]
          name?: string
          org_id?: string
          sort?: number
        }
        Relationships: [
          {
            foreignKeyName: "format_deadlines_format_id_fkey"
            columns: ["format_id"]
            isOneToOne: false
            referencedRelation: "formats"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "format_deadlines_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "orgs"
            referencedColumns: ["id"]
          },
        ]
      }
      format_sections: {
        Row: {
          created_at: string
          id: string
          name: string
          org_id: string
          sort: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
          org_id: string
          sort?: number
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          org_id?: string
          sort?: number
        }
        Relationships: [
          {
            foreignKeyName: "format_sections_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "orgs"
            referencedColumns: ["id"]
          },
        ]
      }
      formats: {
        Row: {
          ask: string
          backup_member_id: string | null
          cost: number
          created_at: string
          id: string
          job: string | null
          lead_member_id: string | null
          name: string
          org_id: string
          per_day_cap: number | null
          per_week_cap: number | null
          request_days: number
          same_week_hours: number | null
          section_id: string | null
          sort: number
        }
        ComputedFields: never
        Insert: {
          ask?: string
          backup_member_id?: string | null
          cost?: number
          created_at?: string
          id?: string
          job?: string | null
          lead_member_id?: string | null
          name: string
          org_id: string
          per_day_cap?: number | null
          per_week_cap?: number | null
          request_days: number
          same_week_hours?: number | null
          section_id?: string | null
          sort?: number
        }
        Update: {
          ask?: string
          backup_member_id?: string | null
          cost?: number
          created_at?: string
          id?: string
          job?: string | null
          lead_member_id?: string | null
          name?: string
          org_id?: string
          per_day_cap?: number | null
          per_week_cap?: number | null
          request_days?: number
          same_week_hours?: number | null
          section_id?: string | null
          sort?: number
        }
        Relationships: [
          {
            foreignKeyName: "formats_backup_member_id_fkey"
            columns: ["backup_member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "formats_lead_member_id_fkey"
            columns: ["lead_member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "formats_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "orgs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "formats_section_id_fkey"
            columns: ["section_id"]
            isOneToOne: false
            referencedRelation: "format_sections"
            referencedColumns: ["id"]
          },
        ]
      }
      members: {
        Row: {
          created_at: string
          email: string
          email_pref: string
          id: string
          invited_at: string | null
          is_admin: boolean
          is_manager: boolean
          is_team: boolean
          jobs: string[]
          name: string
          org_id: string
          user_id: string | null
          weekly_hours: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          email_pref?: string
          id?: string
          invited_at?: string | null
          is_admin?: boolean
          is_manager?: boolean
          is_team?: boolean
          jobs?: string[]
          name?: string
          org_id: string
          user_id?: string | null
          weekly_hours?: number
        }
        Update: {
          created_at?: string
          email?: string
          email_pref?: string
          id?: string
          invited_at?: string | null
          is_admin?: boolean
          is_manager?: boolean
          is_team?: boolean
          jobs?: string[]
          name?: string
          org_id?: string
          user_id?: string | null
          weekly_hours?: number
        }
        Relationships: [
          {
            foreignKeyName: "members_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "orgs"
            referencedColumns: ["id"]
          },
        ]
      }
      ministries: {
        Row: {
          created_at: string
          id: string
          name: string
          org_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
          org_id: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          org_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ministries_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "orgs"
            referencedColumns: ["id"]
          },
        ]
      }
      ministry_budgets: {
        Row: {
          budget: number
          ministry_id: string
          org_id: string
          retainer_fee: number
          year_start_month: number
        }
        ComputedFields: never
        Insert: {
          budget?: number
          ministry_id: string
          org_id: string
          retainer_fee?: number
          year_start_month?: number
        }
        Update: {
          budget?: number
          ministry_id?: string
          org_id?: string
          retainer_fee?: number
          year_start_month?: number
        }
        Relationships: [
          {
            foreignKeyName: "ministry_budgets_ministry_id_fkey"
            columns: ["ministry_id"]
            isOneToOne: true
            referencedRelation: "ministries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ministry_budgets_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "orgs"
            referencedColumns: ["id"]
          },
        ]
      }
      ministry_members: {
        Row: {
          member_id: string
          ministry_id: string
          org_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          member_id: string
          ministry_id: string
          org_id: string
          status?: string
        }
        Update: {
          member_id?: string
          ministry_id?: string
          org_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "ministry_members_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ministry_members_ministry_id_fkey"
            columns: ["ministry_id"]
            isOneToOne: false
            referencedRelation: "ministries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ministry_members_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "orgs"
            referencedColumns: ["id"]
          },
        ]
      }
      org_billing: {
        Row: {
          discount_code: string | null
          org_id: string
          plan: string
          status: string
          stripe_customer_id: string | null
          stripe_subscription_id: string | null
          trial_ends_at: string | null
        }
        ComputedFields: never
        Insert: {
          discount_code?: string | null
          org_id: string
          plan?: string
          status?: string
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          trial_ends_at?: string | null
        }
        Update: {
          discount_code?: string | null
          org_id?: string
          plan?: string
          status?: string
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          trial_ends_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "org_billing_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: true
            referencedRelation: "orgs"
            referencedColumns: ["id"]
          },
        ]
      }
      orgs: {
        Row: {
          charge: boolean
          created_at: string
          features: NonNullable<Json>
          head_color: string | null
          id: string
          jobs: string[]
          line_color: string | null
          logo_path: string | null
          mode: string
          money_view: string
          name: string
          period: string
          setup_done: boolean
          unit: string
        }
        ComputedFields: never
        Insert: {
          charge?: boolean
          created_at?: string
          features?: NonNullable<Json>
          head_color?: string | null
          id?: string
          jobs?: string[]
          line_color?: string | null
          logo_path?: string | null
          mode?: string
          money_view?: string
          name: string
          period?: string
          setup_done?: boolean
          unit?: string
        }
        Update: {
          charge?: boolean
          created_at?: string
          features?: NonNullable<Json>
          head_color?: string | null
          id?: string
          jobs?: string[]
          line_color?: string | null
          logo_path?: string | null
          mode?: string
          money_view?: string
          name?: string
          period?: string
          setup_done?: boolean
          unit?: string
        }
        Relationships: []
      }
      post_dismissals: {
        Row: {
          member_id: string
          org_id: string
          post_id: string
        }
        ComputedFields: never
        Insert: {
          member_id: string
          org_id: string
          post_id: string
        }
        Update: {
          member_id?: string
          org_id?: string
          post_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "post_dismissals_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "post_dismissals_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "orgs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "post_dismissals_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
        ]
      }
      posts: {
        Row: {
          author_member_id: string | null
          body: string
          campaign_id: string
          created_at: string
          design_id: string | null
          id: string
          org_id: string
        }
        ComputedFields: never
        Insert: {
          author_member_id?: string | null
          body: string
          campaign_id: string
          created_at?: string
          design_id?: string | null
          id?: string
          org_id: string
        }
        Update: {
          author_member_id?: string | null
          body?: string
          campaign_id?: string
          created_at?: string
          design_id?: string | null
          id?: string
          org_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "posts_author_member_id_fkey"
            columns: ["author_member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "posts_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "posts_design_id_fkey"
            columns: ["design_id"]
            isOneToOne: false
            referencedRelation: "designs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "posts_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "orgs"
            referencedColumns: ["id"]
          },
        ]
      }
      task_items: {
        Row: {
          done: boolean
          due: string | null
          id: string
          name: string
          org_id: string
          sort: number
          task_id: string
        }
        ComputedFields: never
        Insert: {
          done?: boolean
          due?: string | null
          id?: string
          name: string
          org_id: string
          sort?: number
          task_id: string
        }
        Update: {
          done?: boolean
          due?: string | null
          id?: string
          name?: string
          org_id?: string
          sort?: number
          task_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "task_items_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "orgs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_items_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      tasks: {
        Row: {
          assignee_member_id: string | null
          design_id: string
          done: boolean
          due: string | null
          id: string
          name: string
          org_id: string
          sort: number
        }
        ComputedFields: never
        Insert: {
          assignee_member_id?: string | null
          design_id: string
          done?: boolean
          due?: string | null
          id?: string
          name: string
          org_id: string
          sort?: number
        }
        Update: {
          assignee_member_id?: string | null
          design_id?: string
          done?: boolean
          due?: string | null
          id?: string
          name?: string
          org_id?: string
          sort?: number
        }
        Relationships: [
          {
            foreignKeyName: "tasks_assignee_member_id_fkey"
            columns: ["assignee_member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_design_id_fkey"
            columns: ["design_id"]
            isOneToOne: false
            referencedRelation: "designs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "orgs"
            referencedColumns: ["id"]
          },
        ]
      }
      time_entries: {
        Row: {
          created_at: string
          design_id: string
          hours: number
          id: string
          member_id: string
          note: string
          org_id: string
          worked_on: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          design_id: string
          hours: number
          id?: string
          member_id: string
          note?: string
          org_id: string
          worked_on?: string
        }
        Update: {
          created_at?: string
          design_id?: string
          hours?: number
          id?: string
          member_id?: string
          note?: string
          org_id?: string
          worked_on?: string
        }
        Relationships: [
          {
            foreignKeyName: "time_entries_design_id_fkey"
            columns: ["design_id"]
            isOneToOne: false
            referencedRelation: "designs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "time_entries_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "time_entries_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "orgs"
            referencedColumns: ["id"]
          },
        ]
      }
      timers: {
        Row: {
          design_id: string
          member_id: string
          org_id: string
          started_at: string
        }
        ComputedFields: never
        Insert: {
          design_id: string
          member_id: string
          org_id: string
          started_at?: string
        }
        Update: {
          design_id?: string
          member_id?: string
          org_id?: string
          started_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "timers_design_id_fkey"
            columns: ["design_id"]
            isOneToOne: false
            referencedRelation: "designs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "timers_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: true
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "timers_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "orgs"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      claim_invites: { Args: Record<PropertyKey, never>; Returns: number }
      create_org: {
        Args: { org_mode?: string; org_name: string }
        Returns: string
      }
      request_ministry: { Args: { mid: string }; Returns: undefined }
      update_me: {
        Args: { new_name: string; new_pref: string; o: string }
        Returns: undefined
      }
    }
    Enums: {
      [_ in never]: never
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
    Enums: {},
  },
} as const

