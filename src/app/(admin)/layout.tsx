import { requireRole } from '@/lib/auth/session'
import Link from 'next/link'

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireRole('owner')
  return (
    <div className="min-h-screen bg-gray-50">
      <nav className="bg-white border-b px-6 py-4 flex gap-6">
        <Link href="/admin" className="font-semibold text-gray-700 hover:text-black">Dashboard</Link>
        <Link href="/admin/barbers" className="font-semibold text-gray-700 hover:text-black">Coiffeurs</Link>
        <Link href="/admin/services" className="font-semibold text-gray-700 hover:text-black">Prestations</Link>
        <Link href="/admin/loyalty-rewards" className="font-semibold text-gray-700 hover:text-black">Fidélité</Link>
        <Link href="/admin/settings" className="font-semibold text-gray-700 hover:text-black">Paramètres</Link>
      </nav>
      <main className="p-6">{children}</main>
    </div>
  )
}
