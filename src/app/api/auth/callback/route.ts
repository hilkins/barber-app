import { createClient, createAdminClient } from '@/lib/db/client'
import { NextRequest, NextResponse } from 'next/server'

function safeRedirectPath(next: string | null): string {
  if (!next) return '/'
  // Must be a relative path starting with / and not //
  if (next.startsWith('/') && !next.startsWith('//')) return next
  return '/'
}

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url)
  const code = searchParams.get('code')
  const next = safeRedirectPath(searchParams.get('next'))

  if (code) {
    const supabase = await createClient()
    const { data: { session }, error } = await supabase.auth.exchangeCodeForSession(code)
    if (!error && session) {
      const admin = createAdminClient()
      const { data: existing } = await admin
        .from('users').select('id').eq('id', session.user.id).single()
      if (!existing) {
        const { error: insertError } = await admin.from('users').insert({
          id: session.user.id,
          email: session.user.email!,
          full_name: session.user.user_metadata?.full_name ?? null,
          roles: ['client'],
        })
        if (insertError) {
          return NextResponse.redirect(`${origin}/auth/error`)
        }
      }
      return NextResponse.redirect(`${origin}${next}`)
    }
  }
  return NextResponse.redirect(`${origin}/auth/error`)
}
