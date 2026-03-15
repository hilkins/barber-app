interface Props {
  stampsEarned: number
  stampsRequired: number
  rewardDescription: string
}

export default function StampCard({ stampsEarned, stampsRequired, rewardDescription }: Props) {
  const stamps = Array.from({ length: stampsRequired }, (_, i) => i < stampsEarned)

  return (
    <div className="bg-white rounded-xl border-2 border-black p-6 max-w-sm">
      <h3 className="font-bold text-lg mb-1">Carte fidélité</h3>
      <p className="text-sm text-gray-500 mb-4">Objectif : {rewardDescription}</p>
      <div className="flex flex-wrap gap-2 mb-4">
        {stamps.map((filled, i) => (
          <div
            key={i}
            className={`w-10 h-10 rounded-full border-2 flex items-center justify-center text-lg ${
              filled ? 'bg-black border-black text-white' : 'border-gray-300 text-gray-200'
            }`}
          >
            {filled ? '✓' : '○'}
          </div>
        ))}
      </div>
      <p className="text-sm text-gray-600">
        {stampsEarned} / {stampsRequired} tampons
        {stampsEarned >= stampsRequired && (
          <span className="ml-2 text-green-600 font-semibold">— Récompense disponible !</span>
        )}
      </p>
    </div>
  )
}
