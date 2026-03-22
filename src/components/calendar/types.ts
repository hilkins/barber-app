export type Booking = {
  id: string;
  start_at: string;
  end_at: string;
  status: string;
  guest_email: string | null;
  barber_id: string;
  users: { full_name: string | null; email: string } | null;
  barbers: { id: string; users: { full_name: string | null } | null } | null;
  services: { name: string; price_cents: number } | null;
};
