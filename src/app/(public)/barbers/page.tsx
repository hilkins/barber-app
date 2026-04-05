import { createAdminClient } from "@/lib/db/client";
import Link from "next/link";

export default async function BarbersPage() {
  const admin = createAdminClient();
  const { data: barbers } = await admin
    .from("barbers")
    .select("id, bio, photo_url, users(full_name)")
    .eq("is_active", true)
    .order("created_at");

  return (
    <main className="max-w-5xl mx-auto px-6 py-16">
      <div className="mb-12">
        <h1
          className="font-serif font-light text-4xl mb-3"
          style={{ color: "var(--foreground)" }}
        >
          Notre équipe
        </h1>
        <div className="gold-rule" />
      </div>

      {(barbers ?? []).length === 0 ? (
        <p
          className="font-sans text-sm"
          style={{ color: "var(--muted-foreground)" }}
        >
          Aucun coiffeur disponible pour le moment.
        </p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {(barbers ?? []).map((b: any) => (
            <Link key={b.id} href={`/barbers/${b.id}`} className="group block">
              <div
                className="p-6 rounded-sm transition-shadow hover:shadow-md h-full"
                style={{
                  background: "var(--card)",
                  border: "1px solid var(--border)",
                }}
              >
                <div
                  className="w-20 h-20 rounded-full mb-5 overflow-hidden"
                  style={{
                    background: "var(--muted)",
                    border: "2px solid var(--border)",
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
                <h2
                  className="font-serif font-light text-xl mb-1"
                  style={{ color: "var(--foreground)" }}
                >
                  {b.users?.full_name ?? "Coiffeur"}
                </h2>
                {b.bio && (
                  <p
                    className="font-sans text-sm mt-2 leading-relaxed"
                    style={{ color: "var(--muted-foreground)" }}
                  >
                    {b.bio}
                  </p>
                )}
                <span
                  className="inline-block mt-5 font-sans text-xs tracking-widest uppercase transition-opacity group-hover:opacity-70"
                  style={{
                    color: "var(--gold)",
                    borderBottom: "1px solid var(--gold)",
                    paddingBottom: "2px",
                  }}
                >
                  Voir le profil
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </main>
  );
}
