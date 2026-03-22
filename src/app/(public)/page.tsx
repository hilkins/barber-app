import { createAdminClient } from "@/lib/db/client";
import Link from "next/link";

export default async function LandingPage() {
  const admin = createAdminClient();
  const { data: barbers } = await admin
    .from("barbers")
    .select("id, bio, photo_url, users(full_name)")
    .eq("is_active", true)
    .limit(3);

  return (
    <main>
      {/* Hero */}
      <section
        className="grain-overlay relative py-32 px-6 text-center"
        style={{ background: "var(--charcoal)" }}
      >
        <div className="relative z-10 max-w-2xl mx-auto">
          <p
            className="text-xs tracking-[0.35em] uppercase mb-8 font-sans font-light"
            style={{ color: "var(--gold)" }}
          >
            Coiffure · Style · Élégance
          </p>
          <h1
            className="font-serif font-light leading-none mb-6"
            style={{ color: "oklch(0.97 0.004 85)" }}
          >
            <span className="block text-7xl md:text-8xl">Quincy's</span>
            <span
              className="block text-3xl md:text-4xl italic mt-1"
              style={{ color: "var(--gold)" }}
            >
              Barbershop
            </span>
          </h1>
          <div className="gold-rule mx-auto mb-8" />
          <p
            className="font-serif italic text-xl mb-12 leading-relaxed"
            style={{ color: "oklch(0.97 0.004 85 / 0.6)" }}
          >
            Réservez votre prochain rendez-vous en quelques clics.
          </p>
          <Link href="/booking">
            <button
              className="font-sans text-sm tracking-widest uppercase px-10 py-3.5 rounded-sm transition-opacity hover:opacity-90"
              style={{ background: "var(--gold)", color: "var(--charcoal)" }}
            >
              Prendre rendez-vous
            </button>
          </Link>
        </div>
      </section>

      {/* Team */}
      {(barbers ?? []).length > 0 && (
        <section className="max-w-5xl mx-auto px-6 py-20">
          <div className="text-center mb-12">
            <h2
              className="font-serif font-light text-4xl mb-3"
              style={{ color: "var(--charcoal)" }}
            >
              Notre équipe
            </h2>
            <div className="gold-rule mx-auto" />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-10">
            {(barbers ?? []).map((b: any) => (
              <Link
                key={b.id}
                href={`/barbers/${b.id}`}
                className="group text-center"
              >
                <div
                  className="w-28 h-28 rounded-full mx-auto mb-5 overflow-hidden"
                  style={{
                    border: "2px solid var(--border)",
                    background: "var(--muted)",
                  }}
                >
                  {b.photo_url && (
                    <img
                      src={b.photo_url}
                      alt={b.users?.full_name ?? ""}
                      className="w-full h-full object-cover"
                    />
                  )}
                </div>
                <h3
                  className="font-serif font-light text-xl mb-1 transition-colors group-hover:opacity-70"
                  style={{ color: "var(--charcoal)" }}
                >
                  {b.users?.full_name ?? "Coiffeur"}
                </h3>
                {b.bio && (
                  <p
                    className="font-sans text-sm leading-relaxed"
                    style={{ color: "var(--muted-foreground)" }}
                  >
                    {b.bio}
                  </p>
                )}
              </Link>
            ))}
          </div>
          <div className="text-center mt-10">
            <Link
              href="/barbers"
              className="font-sans text-xs tracking-widest uppercase transition-opacity hover:opacity-70"
              style={{
                color: "var(--gold)",
                borderBottom: "1px solid var(--gold)",
                paddingBottom: "2px",
              }}
            >
              Voir tous nos coiffeurs
            </Link>
          </div>
        </section>
      )}

      {/* Features */}
      <section style={{ background: "var(--muted)" }} className="py-16 px-6">
        <div
          className="max-w-5xl mx-auto grid grid-cols-1 md:grid-cols-3 gap-px"
          style={{
            border: "1px solid var(--border)",
            borderRadius: "var(--radius)",
          }}
        >
          {[
            {
              title: "Réservation en ligne",
              desc: "Choisissez votre coiffeur, prestation et créneau en quelques clics.",
            },
            {
              title: "Carte fidélité",
              desc: "Cumulez des tampons à chaque visite et obtenez des récompenses.",
            },
            {
              title: "Rappels automatiques",
              desc: "Recevez un rappel par email la veille de votre rendez-vous.",
            },
          ].map((f, i) => (
            <div
              key={i}
              className="p-8 text-center"
              style={{ background: "var(--card)" }}
            >
              <div className="gold-rule mx-auto mb-5" />
              <h3
                className="font-serif font-light text-xl mb-2"
                style={{ color: "var(--charcoal)" }}
              >
                {f.title}
              </h3>
              <p
                className="font-sans text-sm leading-relaxed"
                style={{ color: "var(--muted-foreground)" }}
              >
                {f.desc}
              </p>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
