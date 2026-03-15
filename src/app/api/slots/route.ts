import { createAdminClient } from '@/lib/db/client'
import { NextRequest, NextResponse } from 'next/server'
import { generateSlots } from '@/lib/availability/slots'
import { parseISO } from 'date-fns'

export async function GET(req: NextRequest) {
  const { searchParams } = req.nextUrl
  const barberId = searchParams.get('barberId')
  const date = searchParams.get('date')
  const duration = parseInt(searchParams.get('duration') ?? '30')
  if (!barberId || !date) return NextResponse.json([], { status: 400 })

  const admin = createAdminClient()
  const [{ data: avails }, { data: exceptions }, { data: bookings }] = await Promise.all([
    admin.from('availabilities').select('day_of_week, start_time, end_time').eq('barber_id', barberId),
    admin.from('availability_exceptions').select('date, unavailable_all_day, start_time, end_time').eq('barber_id', barberId).eq('date', date),
    admin.from('bookings').select('start_at, end_at').eq('barber_id', barberId).gte('start_at', `${date}T00:00:00Z`).lte('start_at', `${date}T23:59:59Z`).in('status', ['pending', 'confirmed']),
  ])

  const slots = generateSlots({
    availabilities: avails ?? [],
    exceptions: exceptions ?? [],
    existingBookings: bookings ?? [],
    serviceDurationMin: duration,
    date: parseISO(date),
  })
  return NextResponse.json(slots)
}
