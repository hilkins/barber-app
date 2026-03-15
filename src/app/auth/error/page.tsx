import Link from 'next/link'

export default function AuthError() {
  return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="text-center">
        <h1 className="text-2xl font-bold mb-2">Erreur de connexion</h1>
        <p className="text-gray-500 mb-4">La connexion a échoué. Veuillez réessayer.</p>
        <Link href="/booking" className="text-blue-600 underline">Retour à la réservation</Link>
      </div>
    </div>
  )
}
