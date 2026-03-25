"use client";

import { format } from "date-fns";
import { fr } from "date-fns/locale";

export interface ClientRow {
  id: string;
  full_name: string | null;
  email: string;
  phone: string | null;
  created_at: string;
  stamp_count: number;
  completed_bookings: number;
  last_booking_at: string | null;
}

interface Props {
  clients: ClientRow[];
}

export default function ClientsSection({ clients }: Props) {
  return (
    <div>
      <div className="flex justify-between items-start mb-2">
        <h1
          className="font-serif font-light text-3xl"
          style={{ color: "var(--charcoal)" }}
        >
          Clients
        </h1>
        <span
          className="font-sans text-sm"
          style={{ color: "var(--muted-foreground)" }}
        >
          {clients.length} client{clients.length !== 1 ? "s" : ""}
        </span>
      </div>
      <div className="gold-rule mb-8" />

      {clients.length === 0 ? (
        <p
          className="font-sans text-sm"
          style={{ color: "var(--muted-foreground)" }}
        >
          Aucun client enregistré.
        </p>
      ) : (
        <div
          style={{
            border: "1px solid var(--border)",
            borderRadius: "2px",
            overflow: "hidden",
          }}
        >
          {/* Header */}
          <div
            className="grid font-sans text-xs tracking-widest uppercase px-4 py-2.5"
            style={{
              gridTemplateColumns: "2fr 2fr 1fr 1fr 1.5fr",
              background: "var(--muted)",
              color: "var(--muted-foreground)",
              borderBottom: "1px solid var(--border)",
            }}
          >
            <span>Nom</span>
            <span>Email</span>
            <span className="text-center">Tampons</span>
            <span className="text-center">Visites</span>
            <span>Dernière visite</span>
          </div>

          {/* Rows */}
          {clients.map((c, i) => (
            <div
              key={c.id}
              className="grid px-4 py-3 font-sans text-sm items-center"
              style={{
                gridTemplateColumns: "2fr 2fr 1fr 1fr 1.5fr",
                borderTop: i > 0 ? "1px solid var(--border)" : undefined,
                background: "var(--card)",
              }}
            >
              <span style={{ color: "var(--foreground)" }}>
                {c.full_name ?? (
                  <span style={{ color: "var(--muted-foreground)" }}>—</span>
                )}
              </span>
              <span style={{ color: "var(--muted-foreground)" }}>
                {c.email}
              </span>
              <span
                className="text-center font-medium"
                style={{ color: "var(--charcoal)" }}
              >
                {c.stamp_count > 0 ? (
                  <>
                    <span style={{ color: "var(--gold)" }}>★</span>{" "}
                    {c.stamp_count}
                  </>
                ) : (
                  <span style={{ color: "var(--muted-foreground)" }}>0</span>
                )}
              </span>
              <span
                className="text-center"
                style={{ color: "var(--foreground)" }}
              >
                {c.completed_bookings}
              </span>
              <span style={{ color: "var(--muted-foreground)" }}>
                {c.last_booking_at
                  ? format(new Date(c.last_booking_at), "d MMM yyyy", {
                      locale: fr,
                    })
                  : "—"}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
