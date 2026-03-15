import { createClient, createAdminClient } from '@/lib/db/client'
import type { Role, User } from '@/lib/db/types'
import { redirect } from 'next/navigation'

export async function getUser(): Promise<User | null> {
  const supabase = await createClient()
  const { data: { user: authUser }, error } = await supabase.auth.getUser()
  if (error || !authUser) return null
  const admin = createAdminClient()
  const { data } = await admin.from('users').select('*').eq('id', authUser.id).single()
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
