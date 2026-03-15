import Link from 'next/link'
import { requireAuth } from '@/lib/auth/session'
import { LogoutButton } from '@/components/LogoutButton'

export default async function ClientLayout({ children }: { children: React.ReactNode }) {
  const user = await requireAuth()
  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white border-b">
        <div className="max-w-3xl mx-auto px-4 py-4 flex justify-between items-center">
          <Link href="/" className="font-bold text-xl">Le Salon</Link>
          <nav className="flex items-center gap-4">
            <Link href="/barbers" className="text-gray-600 hover:text-black text-sm">Nos coiffeurs</Link>
            <Link href="/booking" className="bg-black text-white px-4 py-2 rounded-lg text-sm hover:bg-gray-800">Réserver</Link>
            <span className="text-sm text-gray-700 font-medium">{user.full_name ?? user.email}</span>
            <LogoutButton />
          </nav>
        </div>
      </header>
      <main className="max-w-3xl mx-auto px-4 py-8">{children}</main>
    </div>
  )
}
