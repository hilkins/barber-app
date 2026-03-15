export type Role = 'client' | 'barber' | 'owner'
export type BookingStatus =
  | 'pending' | 'confirmed' | 'completed'
  | 'cancelled' | 'no_show' | 'no_show_failed'

export interface User {
  id: string; email: string; full_name: string | null
  phone: string | null; roles: Role[]; sms_opt_in: boolean
  created_at: string; updated_at: string
}
export interface Salon {
  id: string; name: string; description: string | null
  address: string | null; phone: string | null
  opening_hours: Record<string, { open: string; close: string }>
  cancellation_window_hours: number; owner_id: string | null; created_at: string
}
export interface Barber {
  id: string; user_id: string; salon_id: string
  bio: string | null; photo_url: string | null; is_active: boolean; created_at: string
}
export interface Service {
  id: string; salon_id: string; name: string
  duration_min: number; price_cents: number; is_active: boolean
}
export interface Booking {
  id: string; salon_id: string; client_id: string | null; barber_id: string
  service_id: string; guest_email: string | null; start_at: string; end_at: string
  status: BookingStatus; sumup_checkout_id: string | null
  sumup_authorized_amount_cents: number | null; sumup_auth_expires_at: string | null
  lock_expires_at: string | null; cancellation_reason: string | null
  cancelled_by: string | null; sms_reminder_sent: boolean; created_at: string
}
export interface LoyaltyCard {
  id: string; client_id: string; salon_id: string
  stamp_count: number; total_visits: number; created_at: string; updated_at: string
}
export interface LoyaltyReward {
  id: string; salon_id: string; stamps_required: number
  reward_description: string; is_active: boolean
}
