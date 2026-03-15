import { createAdminClient } from '@/lib/db/client'
import { NextRequest, NextResponse } from 'next/server'

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id: barberId } = await params
  const admin = createAdminClient()
  const { data } = await admin
    .from('barber_services')
    .select('services(id, name, duration_min, price_cents)')
    .eq('barber_id', barberId)
  const services = (data ?? []).map((d: any) => d.services).filter(Boolean)
  return NextResponse.json(services)
}
