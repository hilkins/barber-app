'use client'

import { format, startOfWeek, addDays, parseISO } from 'date-fns'
import { fr } from 'date-fns/locale'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { cancelBooking, completeBooking, triggerNoShow } from '@/actions/booking'
import { useState } from 'react'

interface BookingWithRelations {
  id: string
  start_at: string
  end_at: string
  status: string
  guest_email: string | null
  users: { full_name: string | null; email: string } | null
  services: { name: string } | null
}

interface Props {
  bookings: BookingWithRelations[]
  weekStart?: Date
}

const STATUS_COLORS: Record<string, string> = {
  pending: 'bg-yellow-100 text-yellow-800',
  confirmed: 'bg-green-100 text-green-800',
  completed: 'bg-gray-100 text-gray-800',
  cancelled: 'bg-red-100 text-red-800',
  no_show: 'bg-orange-100 text-orange-800',
  no_show_failed: 'bg-red-200 text-red-900',
}

export default function AgendaWeekView({ bookings, weekStart }: Props) {
  const [loading, setLoading] = useState<string | null>(null)
  const start = weekStart ?? startOfWeek(new Date(), { weekStartsOn: 1 })
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i))

  const handle = async (action: () => Promise<any>, id: string) => {
    setLoading(id)
    await action()
    setLoading(null)
    window.location.reload()
  }

  return (
    <div className="overflow-x-auto">
      <div className="grid grid-cols-7 gap-1 min-w-[700px]">
        {days.map(day => {
          const dayStr = format(day, 'yyyy-MM-dd')
          const dayBookings = bookings.filter(b => b.start_at.startsWith(dayStr))
          return (
            <div key={dayStr} className="border rounded-lg p-2 min-h-32 bg-white">
              <div className="text-xs font-semibold text-gray-500 mb-2">
                {format(day, 'EEE d', { locale: fr })}
              </div>
              {dayBookings.map(b => (
                <div key={b.id} className="mb-2 p-2 rounded border text-xs">
                  <div className="font-medium">{format(parseISO(b.start_at), 'HH:mm')}</div>
                  <div className="text-gray-600 truncate">{b.users?.full_name ?? b.guest_email ?? 'Client'}</div>
                  <div className="text-gray-500 truncate">{b.services?.name}</div>
                  <span className={`inline-block px-1 rounded text-xs mt-1 ${STATUS_COLORS[b.status] ?? 'bg-gray-100'}`}>
                    {b.status}
                  </span>
                  {b.status === 'confirmed' && (
                    <div className="flex gap-1 mt-1">
                      <button onClick={() => handle(() => completeBooking(b.id), b.id)} className="text-green-700 underline" disabled={loading === b.id}>✓</button>
                      <button onClick={() => handle(() => triggerNoShow(b.id), b.id)} className="text-orange-700 underline" disabled={loading === b.id}>No-show</button>
                      <button onClick={() => handle(() => cancelBooking(b.id), b.id)} className="text-red-700 underline" disabled={loading === b.id}>✕</button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )
        })}
      </div>
    </div>
  )
}
