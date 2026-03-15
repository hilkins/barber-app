import { requireAuth } from '@/lib/auth/session'
import { createAdminClient } from '@/lib/db/client'
import AccountTabs from '@/components/AccountTabs'

const SALON_ID = process.env.NEXT_PUBLIC_SALON_ID ?? ''

export default async function AccountPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>
}) {
  const user = await requireAuth()
  const admin = createAdminClient()
  const { tab } = await searchParams

  const [
    { data: bookings },
    { data: card },
    { data: rewards },
  ] = await Promise.all([
    admin.from('bookings')
      .select('id, start_at, end_at, status, barber_id, service_id, barbers(id, users(full_name)), services(id, name, price_cents)')
      .eq('client_id', user.id)
      .order('start_at', { ascending: false })
      .limit(20),
    admin.from('loyalty_cards')
      .select('*')
      .eq('client_id', user.id)
      .eq('salon_id', SALON_ID)
      .single()
      .then(r => r),
    admin.from('loyalty_rewards')
      .select('*')
      .eq('salon_id', SALON_ID)
      .eq('is_active', true)
      .order('stamps_required'),
  ])

  return (
    <AccountTabs
      user={user}
      bookings={bookings ?? []}
      loyaltyCard={card ?? null}
      rewards={rewards ?? []}
      defaultTab={tab ?? 'reservations'}
    />
  )
}
