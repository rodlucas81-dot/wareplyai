
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "app_settings": {
                  Row: {
                    "key": string,"updated_at": string,"value": NonNullable<Json>
                  }
                  ComputedFields: never
                  Insert: {
                    "key": string,"updated_at"?: string,"value": NonNullable<Json>
                  }
                  Update: {
                    "key"?: string,"updated_at"?: string,"value"?: NonNullable<Json>
                  }
                  Relationships: [
                    
                  ]
                },"lender_responses": {
                  Row: {
                    "author_id": string,"body": string,"created_at": string,"hidden": boolean,"id": string,"lender_id": string,"review_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "author_id"?: string,"body": string,"created_at"?: string,"hidden"?: boolean,"id"?: string,"lender_id": string,"review_id": string,"updated_at"?: string
                  }
                  Update: {
                    "author_id"?: string,"body"?: string,"created_at"?: string,"hidden"?: boolean,"id"?: string,"lender_id"?: string,"review_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "lender_responses_author_id_fkey"
      columns: ["author_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "lender_responses_lender_id_fkey"
      columns: ["lender_id"]
isOneToOne: false
      referencedRelation: "lenders"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "lender_responses_review_id_fkey"
      columns: ["review_id"]
isOneToOne: true
      referencedRelation: "reviews"
      referencedColumns: ["id"]
    }
                  ]
                },"lenders": {
                  Row: {
                    "channels": (string)[],"created_at": string,"id": string,"name": string,"nmls_id": string | null,"products": (string)[],"slug": string,"states": (string)[],"status": Database["public"]['Enums']["lender_status"],"suggested_by": string | null,"suggestion_note": string | null,"website": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "channels"?: (string)[],"created_at"?: string,"id"?: string,"name": string,"nmls_id"?: string | null,"products"?: (string)[],"slug": string,"states"?: (string)[],"status"?: Database["public"]['Enums']["lender_status"],"suggested_by"?: string | null,"suggestion_note"?: string | null,"website"?: string | null
                  }
                  Update: {
                    "channels"?: (string)[],"created_at"?: string,"id"?: string,"name"?: string,"nmls_id"?: string | null,"products"?: (string)[],"slug"?: string,"states"?: (string)[],"status"?: Database["public"]['Enums']["lender_status"],"suggested_by"?: string | null,"suggestion_note"?: string | null,"website"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "lenders_suggested_by_fkey"
      columns: ["suggested_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "admin_note": string | null,"approved_at": string | null,"approved_by": string | null,"company": string,"created_at": string,"full_name": string,"id": string,"lender_id": string | null,"license_state": string | null,"nmls_id": string | null,"requested_lender_name": string | null,"role": Database["public"]['Enums']["user_role"],"status": Database["public"]['Enums']["account_status"],"work_email": string
                  }
                  ComputedFields: never
                  Insert: {
                    "admin_note"?: string | null,"approved_at"?: string | null,"approved_by"?: string | null,"company": string,"created_at"?: string,"full_name": string,"id": string,"lender_id"?: string | null,"license_state"?: string | null,"nmls_id"?: string | null,"requested_lender_name"?: string | null,"role"?: Database["public"]['Enums']["user_role"],"status"?: Database["public"]['Enums']["account_status"],"work_email": string
                  }
                  Update: {
                    "admin_note"?: string | null,"approved_at"?: string | null,"approved_by"?: string | null,"company"?: string,"created_at"?: string,"full_name"?: string,"id"?: string,"lender_id"?: string | null,"license_state"?: string | null,"nmls_id"?: string | null,"requested_lender_name"?: string | null,"role"?: Database["public"]['Enums']["user_role"],"status"?: Database["public"]['Enums']["account_status"],"work_email"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "profiles_approved_by_fkey"
      columns: ["approved_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "profiles_lender_fk"
      columns: ["lender_id"]
isOneToOne: false
      referencedRelation: "lenders"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "profiles_license_state_fkey"
      columns: ["license_state"]
isOneToOne: false
      referencedRelation: "us_states"
      referencedColumns: ["code"]
    }
                  ]
                },"review_authors": {
                  Row: {
                    "author_id": string,"created_at": string,"review_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "author_id": string,"created_at"?: string,"review_id": string
                  }
                  Update: {
                    "author_id"?: string,"created_at"?: string,"review_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "review_authors_author_id_fkey"
      columns: ["author_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "review_authors_review_id_fkey"
      columns: ["review_id"]
isOneToOne: true
      referencedRelation: "reviews"
      referencedColumns: ["id"]
    }
                  ]
                },"review_reports": {
                  Row: {
                    "created_at": string,"id": string,"reason": string,"reporter_id": string,"resolved_at": string | null,"resolved_by": string | null,"review_id": string,"status": Database["public"]['Enums']["report_status"]
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"reason": string,"reporter_id"?: string,"resolved_at"?: string | null,"resolved_by"?: string | null,"review_id": string,"status"?: Database["public"]['Enums']["report_status"]
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"reason"?: string,"reporter_id"?: string,"resolved_at"?: string | null,"resolved_by"?: string | null,"review_id"?: string,"status"?: Database["public"]['Enums']["report_status"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "review_reports_reporter_id_fkey"
      columns: ["reporter_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "review_reports_resolved_by_fkey"
      columns: ["resolved_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "review_reports_review_id_fkey"
      columns: ["review_id"]
isOneToOne: false
      referencedRelation: "reviews"
      referencedColumns: ["id"]
    }
                  ]
                },"reviews": {
                  Row: {
                    "author_label": string,"close_quarter": string | null,"created_at": string,"edited_after_publish": boolean,"honored_lock": boolean | null,"id": string,"is_sample": boolean,"lender_id": string,"loan_type": string | null,"moderation_note": string | null,"product": string | null,"published_at": string | null,"r_ae": number,"r_appraisal": number,"r_closing": number,"r_communication": number,"r_pricing": number,"r_processing": number,"r_turn_times": number,"r_underwriting": number,"state": string | null,"status": Database["public"]['Enums']["review_status"],"tip": string | null,"updated_at": string,"went_well": string | null,"went_wrong": string | null,"would_send_again": boolean,"review_period": string | null,"review_weight": number | null
                  }
                  ComputedFields: "review_period" | "review_weight"
                  Insert: {
                    "author_label": string,"close_quarter"?: string | null,"created_at"?: string,"edited_after_publish"?: boolean,"honored_lock"?: boolean | null,"id"?: string,"is_sample"?: boolean,"lender_id": string,"loan_type"?: string | null,"moderation_note"?: string | null,"product"?: string | null,"published_at"?: string | null,"r_ae": number,"r_appraisal": number,"r_closing": number,"r_communication": number,"r_pricing": number,"r_processing": number,"r_turn_times": number,"r_underwriting": number,"state"?: string | null,"status"?: Database["public"]['Enums']["review_status"],"tip"?: string | null,"updated_at"?: string,"went_well"?: string | null,"went_wrong"?: string | null,"would_send_again": boolean
                  }
                  Update: {
                    "author_label"?: string,"close_quarter"?: string | null,"created_at"?: string,"edited_after_publish"?: boolean,"honored_lock"?: boolean | null,"id"?: string,"is_sample"?: boolean,"lender_id"?: string,"loan_type"?: string | null,"moderation_note"?: string | null,"product"?: string | null,"published_at"?: string | null,"r_ae"?: number,"r_appraisal"?: number,"r_closing"?: number,"r_communication"?: number,"r_pricing"?: number,"r_processing"?: number,"r_turn_times"?: number,"r_underwriting"?: number,"state"?: string | null,"status"?: Database["public"]['Enums']["review_status"],"tip"?: string | null,"updated_at"?: string,"went_well"?: string | null,"went_wrong"?: string | null,"would_send_again"?: boolean
                  }
                  Relationships: [
                    {
      foreignKeyName: "reviews_lender_id_fkey"
      columns: ["lender_id"]
isOneToOne: false
      referencedRelation: "lenders"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reviews_state_fkey"
      columns: ["state"]
isOneToOne: false
      referencedRelation: "us_states"
      referencedColumns: ["code"]
    }
                  ]
                },"us_states": {
                  Row: {
                    "code": string,"name": string
                  }
                  ComputedFields: never
                  Insert: {
                    "code": string,"name": string
                  }
                  Update: {
                    "code"?: string,"name"?: string
                  }
                  Relationships: [
                    
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "assert_clean":
{ Args: { "p_field": string,"p_value": string }; Returns: undefined
                           },
"author_label_for":
{ Args: { "p_user": string }; Returns: string
                           },
"is_admin":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"is_approved_lo":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"lender_quarter_trend":
{ Args: { "p_lender_id": string }; Returns: {
              "overall": number,"quarter": string,"review_count": number
            }[]
                           },
"lender_scores":
{ Args: { "p_lender_id"?: string,"p_product"?: string,"p_quarter"?: string,"p_since"?: string,"p_state"?: string }; Returns: {
              "ae": number,"appraisal": number,"closing": number,"communication": number,"honored_lock_pct": number,"lender_id": string,"overall": number,"pricing": number,"processing": number,"review_count": number,"turn_times": number,"underwriting": number,"would_send_again_pct": number
            }[]
                           },
"my_lender_id":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"pii_findings":
{ Args: { "t": string }; Returns: (string)[]
                           },
"quarter_end":
{ Args: { "q": string }; Returns: string
                           },
"quarter_of":
{ Args: { "d": string }; Returns: string
                           },
"review_period":
{ Args: { "r": Omit<Database["public"]['Tables']["reviews"]['Row'], Database["public"]['Tables']["reviews"]['ComputedFields']> }; Returns: string
                           },
"review_weight":
{ Args: { "r": Omit<Database["public"]['Tables']["reviews"]['Row'], Database["public"]['Tables']["reviews"]['ComputedFields']> }; Returns: number
                           },
"setting":
{ Args: { "p_key": string }; Returns: Json
                           },
"submit_review":
{ Args: { "p_ae": number,"p_appraisal": number,"p_close_quarter"?: string,"p_closing": number,"p_communication": number,"p_honored_lock"?: boolean,"p_lender_id": string,"p_loan_type"?: string,"p_one_loan_attested"?: boolean,"p_pricing": number,"p_processing": number,"p_product"?: string,"p_state"?: string,"p_tip"?: string,"p_turn_times": number,"p_underwriting": number,"p_went_well"?: string,"p_went_wrong"?: string,"p_would_send_again": boolean }; Returns: string
                           },
"update_review":
{ Args: { "p_ae": number,"p_appraisal": number,"p_close_quarter"?: string,"p_closing": number,"p_communication": number,"p_honored_lock"?: boolean,"p_loan_type"?: string,"p_pricing": number,"p_processing": number,"p_product"?: string,"p_review_id": string,"p_state"?: string,"p_tip"?: string,"p_turn_times": number,"p_underwriting": number,"p_went_well"?: string,"p_went_wrong"?: string,"p_would_send_again": boolean }; Returns: undefined
                           }
          }
          Enums: {
            "account_status": "pending"|"approved"|"rejected"|"suspended","lender_status": "pending"|"approved"|"rejected","report_status": "open"|"dismissed"|"actioned","review_status": "pending"|"published"|"rejected"|"hidden","user_role": "admin"|"lo"|"lender_rep"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            "account_status": ["pending", "approved", "rejected", "suspended"],"lender_status": ["pending", "approved", "rejected"],"report_status": ["open", "dismissed", "actioned"],"review_status": ["pending", "published", "rejected", "hidden"],"user_role": ["admin", "lo", "lender_rep"]
          }
        }
} as const
