import { createClient, createAdminClient } from '@/lib/db/client'
import type { Role, User } from '@/lib/db/types'
import { redirect } from 'next/navigation'

export async function getSession() {
  const supabase = createClient()
  const { data: { session } } = await supabase.auth.getSession()
  return session
}

export async function getUser(): Promise<User | null> {
  const session = await getSession()
  if (!session) return null
  const admin = createAdminClient()
  const { data } = await admin.from('users').select('*').eq('id', session.user.id).single()
  return data
}

export async function requireAuth(): Promise<User> {
  const user = await getUser()
  if (!user) redirect('/auth/login')
  return user
}

export async function requireRole(role: Role): Promise<User> {
  const user = await requireAuth()
  if (!user.roles.includes(role)) redirect('/')
  return user
}
