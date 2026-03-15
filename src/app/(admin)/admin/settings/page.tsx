import { createAdminClient } from '@/lib/db/client'
import { requireRole } from '@/lib/auth/session'
import SettingsSection from '@/components/admin/SettingsSection'

export default async function AdminSettingsPage() {
  await requireRole('owner')
  const admin = createAdminClient()

  const { data: salons } = await admin.from('salons').select('id, name, address, phone, cancellation_window_hours').limit(1)
  const salon = salons?.[0]

  return (
    <SettingsSection
      salon={{
        id: salon?.id ?? '',
        name: salon?.name ?? null,
        address: salon?.address ?? null,
        phone: salon?.phone ?? null,
        cancellation_window_hours: salon?.cancellation_window_hours ?? 24,
      }}
    />
  )
}
