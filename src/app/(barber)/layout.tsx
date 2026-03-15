import { requireRole } from '@/lib/auth/session'
import Link from 'next/link'

export default async function BarberLayout({ children }: { children: React.ReactNode }) {
  await requireRole('barber')
  return (
    <div className="min-h-screen bg-gray-50">
      <nav className="bg-white border-b px-6 py-4 flex gap-6">
        <Link href="/dashboard" className="font-semibold text-gray-700 hover:text-black">Agenda</Link>
        <Link href="/availability" className="font-semibold text-gray-700 hover:text-black">Disponibilités</Link>
      </nav>
      <main className="p-6">{children}</main>
    </div>
  )
}
