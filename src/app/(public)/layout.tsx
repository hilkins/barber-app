import Link from 'next/link'
import { getUser } from '@/lib/auth/session'
import { LogoutButton } from '@/components/LogoutButton'

export default async function PublicLayout({ children }: { children: React.ReactNode }) {
  const user = await getUser()

  return (
    <div>
      <header className="bg-white border-b">
        <div className="max-w-5xl mx-auto px-4 py-4 flex justify-between items-center">
          <Link href="/" className="font-bold text-xl">Le Salon</Link>
          <nav className="flex items-center gap-4">
            <Link href="/barbers" className="text-gray-600 hover:text-black text-sm">Nos coiffeurs</Link>
            <Link href="/booking" className="bg-black text-white px-4 py-2 rounded-lg text-sm hover:bg-gray-800">Réserver</Link>
            {user ? (
              <>
                {user.roles.some((r: string) => ['barber', 'owner'].includes(r)) && (
                  <Link
                    href={user.roles.includes('owner') ? '/admin' : '/dashboard'}
                    className="text-sm text-gray-600 hover:text-black"
                  >
                    Dashboard
                  </Link>
                )}
                <Link href="/account" className="text-sm text-gray-700 font-medium hover:text-black">
                  {user.full_name ?? user.email}
                </Link>
                <LogoutButton />
              </>
            ) : (
              <Link href="/auth/login" className="text-sm text-gray-600 hover:text-black border border-gray-300 px-3 py-1.5 rounded-lg">
                Connexion
              </Link>
            )}
          </nav>
        </div>
      </header>
      {children}
    </div>
  )
}
