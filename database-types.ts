// Type declarations for the private worker and the read-only island feed.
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
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      bellwake_agents: {
        Row: {
          goal: string
          history: NonNullable<Json>
          memory: NonNullable<Json>
          needs: NonNullable<Json>
          updated_at: string
          who: string
        }
        ComputedFields: never
        Insert: {
          goal?: string
          history?: NonNullable<Json>
          memory?: NonNullable<Json>
          needs: NonNullable<Json>
          updated_at?: string
          who: string
        }
        Update: {
          goal?: string
          history?: NonNullable<Json>
          memory?: NonNullable<Json>
          needs?: NonNullable<Json>
          updated_at?: string
          who?: string
        }
        Relationships: []
      }
      bellwake_public: {
        Row: {
          beats: NonNullable<Json>
          generated_at: string | null
          id: number
          interval_seconds: number
          recent: NonNullable<Json>
          round: number
          source: string
          started_at: string
        }
        ComputedFields: never
        Insert: {
          beats?: NonNullable<Json>
          generated_at?: string | null
          id?: number
          interval_seconds?: number
          recent?: NonNullable<Json>
          round?: number
          source?: string
          started_at?: string
        }
        Update: {
          beats?: NonNullable<Json>
          generated_at?: string | null
          id?: number
          interval_seconds?: number
          recent?: NonNullable<Json>
          round?: number
          source?: string
          started_at?: string
        }
        Relationships: []
      }
      bellwake_rounds: {
        Row: {
          beats: NonNullable<Json>
          generated_at: string
          initiator: string
          miso_output: NonNullable<Json>
          model: string
          nori_output: NonNullable<Json>
          round: number
          slot_id: number
        }
        ComputedFields: never
        Insert: {
          beats: NonNullable<Json>
          generated_at?: string
          initiator: string
          miso_output: NonNullable<Json>
          model: string
          nori_output: NonNullable<Json>
          round: number
          slot_id: number
        }
        Update: {
          beats?: NonNullable<Json>
          generated_at?: string
          initiator?: string
          miso_output?: NonNullable<Json>
          model?: string
          nori_output?: NonNullable<Json>
          round?: number
          slot_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "bellwake_rounds_slot_id_fkey"
            columns: ["slot_id"]
            isOneToOne: false
            referencedRelation: "bellwake_slots"
            referencedColumns: ["id"]
          },
        ]
      }
      bellwake_settings: {
        Row: {
          enabled: boolean
          id: number
          interval_minutes: number
          test_rounds_left: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          enabled?: boolean
          id?: number
          interval_minutes?: number
          test_rounds_left?: number
          updated_at?: string
        }
        Update: {
          enabled?: boolean
          id?: number
          interval_minutes?: number
          test_rounds_left?: number
          updated_at?: string
        }
        Relationships: []
      }
      bellwake_slots: {
        Row: {
          calls_used: number
          created_at: string
          embedding_used: boolean
          ends_at: string
          error: string | null
          id: number
          interval_seconds: number
          is_test: boolean
          slot_start: string
          status: string
        }
        ComputedFields: never
        Insert: {
          calls_used?: number
          created_at?: string
          embedding_used?: boolean
          ends_at: string
          error?: string | null
          id?: never
          interval_seconds: number
          is_test?: boolean
          slot_start: string
          status?: string
        }
        Update: {
          calls_used?: number
          created_at?: string
          embedding_used?: boolean
          ends_at?: string
          error?: string | null
          id?: never
          interval_seconds?: number
          is_test?: boolean
          slot_start?: string
          status?: string
        }
        Relationships: []
      }
      kumo_events: {
        Row: {
          created_at: string
          day: number
          event_id: string
          payload: NonNullable<Json>
          round: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          day: number
          event_id: string
          payload: NonNullable<Json>
          round: number
        }
        Update: {
          created_at?: string
          day?: number
          event_id?: string
          payload?: NonNullable<Json>
          round?: number
        }
        Relationships: []
      }
      kumo_memory: {
        Row: {
          created_at: string
          day: number
          embedding: string
          event_id: string
          note: string
          semantic: string | null
          who: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          day: number
          embedding: string
          event_id: string
          note: string
          semantic?: string | null
          who: string
        }
        Update: {
          created_at?: string
          day?: number
          embedding?: string
          event_id?: string
          note?: string
          semantic?: string | null
          who?: string
        }
        Relationships: []
      }
      kumo_nights: {
        Row: {
          created_at: string
          day: number
          payload: NonNullable<Json>
          who: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          day: number
          payload: NonNullable<Json>
          who: string
        }
        Update: {
          created_at?: string
          day?: number
          payload?: NonNullable<Json>
          who?: string
        }
        Relationships: []
      }
      kumo_public: {
        Row: {
          id: number
          snapshot: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          id?: number
          snapshot?: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          id?: number
          snapshot?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: []
      }
      kumo_state: {
        Row: {
          id: number
          revision: number
          round_seen: number
          state: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          id?: number
          revision?: number
          round_seen?: number
          state?: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          id?: number
          revision?: number
          round_seen?: number
          state?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      bellwake_claim_slot: {
        Args: Record<PropertyKey, never>
        Returns: {
          interval_seconds: number
          is_test: boolean
          slot_id: number
        }[]
      }
      bellwake_commit_round: {
        Args: {
          p_beats: Json
          p_initiator: string
          p_lines: Json
          p_miso_output: Json
          p_miso_state: Json
          p_model: string
          p_nori_output: Json
          p_nori_state: Json
          p_slot: number
        }
        Returns: number
      }
      bellwake_fail_slot: {
        Args: { p_error: string; p_slot: number }
        Returns: undefined
      }
      bellwake_use_call: { Args: { p_slot: number }; Returns: boolean }
      kumo_claim_embedding: { Args: { p_slot: number }; Returns: boolean }
      kumo_index: { Args: { p_entries: Json }; Returns: number }
      kumo_match: {
        Args: { p_limit: number; p_query: Json; p_who: string }
        Returns: {
          day: number
          event_id: string
          note: string
          score: number
        }[]
      }
      kumo_record: {
        Args: {
          p_events: Json
          p_memories: Json
          p_nights: Json
          p_revision: number
          p_round: number
          p_slot: number
          p_snapshot: Json
          p_state: Json
        }
        Returns: boolean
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
