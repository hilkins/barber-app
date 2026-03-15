'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { createClient } from '@supabase/supabase-js'

export default function AuthStep({ onContinue }: { onContinue: (guestEmail?: string) => void }) {
  const [guestEmail, setGuestEmail] = useState('')
  const [showGuest, setShowGuest] = useState(false)

  const signInWithGoogle = async () => {
    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    )
    await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/api/auth/callback?next=/booking` },
    })
  }

  if (showGuest) {
    return (
      <div>
        <h2 className="text-xl font-semibold mb-4">Votre adresse email</h2>
        <div className="space-y-3">
          <div>
            <Label htmlFor="email">Email</Label>
            <Input id="email" type="email" value={guestEmail} onChange={e => setGuestEmail(e.target.value)} placeholder="votre@email.fr" />
          </div>
          <Button className="w-full" onClick={() => onContinue(guestEmail)} disabled={!guestEmail.includes('@')}>
            Continuer sans compte
          </Button>
          <button className="w-full text-sm text-gray-500 underline" onClick={() => setShowGuest(false)}>
            Retour
          </button>
        </div>
      </div>
    )
  }

  return (
    <div>
      <h2 className="text-xl font-semibold mb-4">Identification</h2>
      <p className="text-gray-500 text-sm mb-6">Connectez-vous pour cumuler des tampons fidélité</p>
      <div className="space-y-3">
        <Button className="w-full" onClick={signInWithGoogle}>
          Continuer avec Google
        </Button>
        <Button variant="outline" className="w-full" onClick={() => setShowGuest(true)}>
          Continuer sans compte
        </Button>
      </div>
    </div>
  )
}
