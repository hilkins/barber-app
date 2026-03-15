import Link from 'next/link'

export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <div>
      <header className="bg-white border-b">
        <div className="max-w-5xl mx-auto px-4 py-4 flex justify-between items-center">
          <Link href="/" className="font-bold text-xl">Le Salon</Link>
          <nav className="flex gap-6">
            <Link href="/barbers" className="text-gray-600 hover:text-black text-sm">Nos coiffeurs</Link>
            <Link href="/booking" className="bg-black text-white px-4 py-2 rounded-lg text-sm hover:bg-gray-800">Réserver</Link>
          </nav>
        </div>
      </header>
      {children}
    </div>
  )
}
