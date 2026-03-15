'use client'

import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'

interface Barber { id: string; bio: string | null; photo_url: string | null; users: { full_name: string | null } | null }

interface Props {
  salonId: string
  onSelect: (id: string, name: string) => void
}

export default function BarberStep({ salonId, onSelect }: Props) {
  const [barbers, setBarbers] = useState<Barber[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetch(`/api/barbers?salonId=${salonId}`)
      .then(r => r.json())
      .then(data => { setBarbers(data); setLoading(false) })
  }, [salonId])

  if (loading) return <div className="text-center py-8 text-gray-500">Chargement...</div>

  return (
    <div>
      <h2 className="text-xl font-semibold mb-4">Choisissez un coiffeur</h2>
      <div className="grid gap-3">
        {barbers.map(b => (
          <Card key={b.id} className="p-4 cursor-pointer hover:bg-gray-50" onClick={() => onSelect(b.id, b.users?.full_name ?? 'Coiffeur')}>
            <div className="flex items-center gap-3">
              {b.photo_url && <img src={b.photo_url} alt="" className="w-12 h-12 rounded-full object-cover" />}
              <div>
                <div className="font-medium">{b.users?.full_name ?? 'Coiffeur'}</div>
                {b.bio && <div className="text-sm text-gray-500">{b.bio}</div>}
              </div>
            </div>
          </Card>
        ))}
      </div>
    </div>
  )
}
