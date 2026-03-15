'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { upsertAvailability, deleteAvailability } from '@/actions/availability'

interface Availability {
  id: string
  day_of_week: number
  start_time: string
  end_time: string
}

const DAYS = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam']

interface Props {
  barberId: string
  availabilities: Availability[]
}

export default function AvailabilityCalendar({ barberId, availabilities }: Props) {
  const [saving, setSaving] = useState(false)

  const avail = (day: number) => availabilities.find(a => a.day_of_week === day)

  const save = async (day: number, startTime: string, endTime: string) => {
    setSaving(true)
    const existing = avail(day)
    await upsertAvailability({ barberId, dayOfWeek: day, startTime, endTime, id: existing?.id })
    setSaving(false)
    window.location.reload()
  }

  const remove = async (id: string) => {
    setSaving(true)
    await deleteAvailability(id)
    setSaving(false)
    window.location.reload()
  }

  return (
    <div className="space-y-3">
      {DAYS.map((dayName, day) => {
        const a = avail(day)
        return (
          <div key={day} className="flex items-center gap-3 p-3 border rounded-lg">
            <span className="w-8 font-medium text-sm">{dayName}</span>
            {a ? (
              <>
                <span className="text-sm text-gray-600">{a.start_time} – {a.end_time}</span>
                <Button variant="destructive" size="sm" onClick={() => remove(a.id)} disabled={saving}>Supprimer</Button>
              </>
            ) : (
              <form onSubmit={e => {
                e.preventDefault()
                const fd = new FormData(e.currentTarget)
                save(day, fd.get('start') as string, fd.get('end') as string)
              }} className="flex items-center gap-2">
                <Input name="start" type="time" defaultValue="09:00" className="w-28" />
                <span className="text-gray-400">–</span>
                <Input name="end" type="time" defaultValue="18:00" className="w-28" />
                <Button type="submit" size="sm" disabled={saving}>Ajouter</Button>
              </form>
            )}
          </div>
        )
      })}
    </div>
  )
}
