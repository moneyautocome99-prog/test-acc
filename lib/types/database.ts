export type Json = string | number | boolean | null | { [key: string]: Json } | Json[]

export type UserRole = 'driver' | 'boss'
export type AllowanceType = 'meal' | 'transport' | 'overnight' | 'adhoc'
export type ClaimStatus = 'pending' | 'approved' | 'rejected'
export type CorrectionStatus = 'pending' | 'approved' | 'rejected'
export type PayrollStatus = 'draft' | 'finalized'

export interface Database {
  public: {
    Tables: {
      users: {
        Row: {
          id: string
          phone: string
          name: string
          role: UserRole
          is_active: boolean
          created_at: string
          salary: number | null
          ic_number: string | null
          bank_name: string | null
          bank_account: string | null
          emergency_contact: string | null
        }
        Insert: {
          id?: string
          phone: string
          name: string
          role: UserRole
          is_active?: boolean
          created_at?: string
          salary?: number | null
          ic_number?: string | null
          bank_name?: string | null
          bank_account?: string | null
          emergency_contact?: string | null
        }
        Update: {
          id?: string
          phone?: string
          name?: string
          role?: UserRole
          is_active?: boolean
          created_at?: string
          salary?: number | null
          ic_number?: string | null
          bank_name?: string | null
          bank_account?: string | null
          emergency_contact?: string | null
        }
        Relationships: []
      }
      attendance: {
        Row: {
          id: string
          user_id: string
          date: string
          clock_in_at: string | null
          clock_in_lat: number | null
          clock_in_lng: number | null
          clock_out_at: string | null
          clock_out_lat: number | null
          clock_out_lng: number | null
          regular_hours: number | null
          ot_hours: number | null
        }
        Insert: {
          id?: string
          user_id: string
          date: string
          clock_in_at?: string | null
          clock_in_lat?: number | null
          clock_in_lng?: number | null
          clock_out_at?: string | null
          clock_out_lat?: number | null
          clock_out_lng?: number | null
        }
        Update: {
          id?: string
          user_id?: string
          date?: string
          clock_in_at?: string | null
          clock_in_lat?: number | null
          clock_in_lng?: number | null
          clock_out_at?: string | null
          clock_out_lat?: number | null
          clock_out_lng?: number | null
        }
        Relationships: []
      }
      time_corrections: {
        Row: {
          id: string
          attendance_id: string
          user_id: string
          reason: string
          requested_clock_in: string | null
          requested_clock_out: string | null
          status: CorrectionStatus
          reviewed_by: string | null
          reviewed_at: string | null
          created_at: string
        }
        Insert: {
          id?: string
          attendance_id: string
          user_id: string
          reason: string
          requested_clock_in?: string | null
          requested_clock_out?: string | null
          status?: CorrectionStatus
          reviewed_by?: string | null
          reviewed_at?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          attendance_id?: string
          user_id?: string
          reason?: string
          requested_clock_in?: string | null
          requested_clock_out?: string | null
          status?: CorrectionStatus
          reviewed_by?: string | null
          reviewed_at?: string | null
          created_at?: string
        }
        Relationships: []
      }
      allowance_claims: {
        Row: {
          id: string
          user_id: string
          date: string
          type: AllowanceType
          amount: number
          description: string | null
          receipt_url: string | null
          status: ClaimStatus
          reject_reason: string | null
          reviewed_by: string | null
          reviewed_at: string | null
          created_at: string
        }
        Insert: {
          id?: string
          user_id: string
          date: string
          type: AllowanceType
          amount: number
          description?: string | null
          receipt_url?: string | null
          status?: ClaimStatus
          reject_reason?: string | null
          reviewed_by?: string | null
          reviewed_at?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          date?: string
          type?: AllowanceType
          amount?: number
          description?: string | null
          receipt_url?: string | null
          status?: ClaimStatus
          reject_reason?: string | null
          reviewed_by?: string | null
          reviewed_at?: string | null
          created_at?: string
        }
        Relationships: []
      }
      payroll_records: {
        Row: {
          id: string
          user_id: string
          month: string
          base_salary: number
          ot_pay: number
          total_allowances: number
          gross_pay: number
          epf_employee: number
          epf_employer: number
          socso_employee: number
          socso_employer: number
          net_pay: number
          status: PayrollStatus
          finalized_at: string | null
          finalized_by: string | null
        }
        Insert: {
          id?: string
          user_id: string
          month: string
          base_salary: number
          ot_pay?: number
          total_allowances?: number
          gross_pay: number
          epf_employee?: number
          epf_employer?: number
          socso_employee?: number
          socso_employer?: number
          net_pay: number
          status?: PayrollStatus
          finalized_at?: string | null
          finalized_by?: string | null
        }
        Update: {
          id?: string
          user_id?: string
          month?: string
          base_salary?: number
          ot_pay?: number
          total_allowances?: number
          gross_pay?: number
          epf_employee?: number
          epf_employer?: number
          socso_employee?: number
          socso_employer?: number
          net_pay?: number
          status?: PayrollStatus
          finalized_at?: string | null
          finalized_by?: string | null
        }
        Relationships: []
      }
      app_settings: {
        Row: {
          key: string
          value: string
        }
        Insert: {
          key: string
          value: string
        }
        Update: {
          key?: string
          value?: string
        }
        Relationships: []
      }
    }
    Views: Record<string, never>
    Functions: Record<string, never>
    Enums: Record<string, never>
    CompositeTypes: Record<string, never>
  }
}

export type AppUser = Database['public']['Tables']['users']['Row']
export type Attendance = Database['public']['Tables']['attendance']['Row']
export type TimeCorrection = Database['public']['Tables']['time_corrections']['Row']
export type AllowanceClaim = Database['public']['Tables']['allowance_claims']['Row']
export type PayrollRecord = Database['public']['Tables']['payroll_records']['Row']
export type AppSetting = Database['public']['Tables']['app_settings']['Row']
