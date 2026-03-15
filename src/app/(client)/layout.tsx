import { requireAuth } from '@/lib/auth/session'
import Link from 'next/link'

export default async function ClientLayout({ children }: { children: React.ReactNode }) {
  await requireAuth()
  return (
    <div className="min-h-screen bg-gray-50">
      <nav className="bg-white border-b px-6 py-4 flex gap-6">
        <Link href="/history" className="font-semibold text-gray-700 hover:text-black">Mes réservations</Link>
        <Link href="/loyalty" className="font-semibold text-gray-700 hover:text-black">Fidélité</Link>
        <Link href="/account" className="font-semibold text-gray-700 hover:text-black">Mon compte</Link>
      </nav>
      <main className="p-6 max-w-3xl mx-auto">{children}</main>
    </div>
  )
}
