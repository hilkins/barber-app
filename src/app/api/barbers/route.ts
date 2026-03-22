import { createAdminClient } from '@/lib/db/client'
import { NextRequest, NextResponse } from 'next/server'

export async function GET(req: NextRequest) {
  const salonId = req.nextUrl.searchParams.get('salonId')
  const serviceId = req.nextUrl.searchParams.get('serviceId')
  if (!salonId) return NextResponse.json([], { status: 400 })
  const admin = createAdminClient()

  let barberIds: string[] | null = null
  if (serviceId) {
    const { data: bs } = await admin
      .from('barber_services')
      .select('barber_id')
      .eq('service_id', serviceId)
    barberIds = (bs ?? []).map((b: any) => b.barber_id)
    if (barberIds.length === 0) return NextResponse.json([])
  }

  let query = admin
    .from('barbers')
    .select('id, bio, photo_url, users(full_name)')
    .eq('salon_id', salonId)
    .eq('is_active', true)

  if (barberIds) query = query.in('id', barberIds)

  const { data } = await query
  return NextResponse.json(data ?? [])
}
