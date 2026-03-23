"use client";

import { useTransition, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { upsertBarber } from "@/actions/admin";

type Barber = {
  id: string;
  bio: string | null;
  is_active: boolean;
  users: {
    full_name: string | null;
    email: string;
  } | null;
};

type NonBarberUser = {
  id: string;
  email: string;
  full_name: string | null;
};

type Props = {
  salonId: string;
  barbers: Barber[];
  nonBarberUsers: NonBarberUser[];
};

type AddFormState = {
  userId: string;
  bio: string;
};

const defaultAddForm: AddFormState = {
  userId: "",
  bio: "",
};

const inputStyle = {
  background: "var(--background)",
  border: "1px solid var(--border)",
  color: "var(--foreground)",
  borderRadius: "2px",
  outline: "none",
} as const;

export default function BarbersSection({
  salonId,
  barbers,
  nonBarberUsers,
}: Props) {
  const [isPending, startTransition] = useTransition();
  const [showAddForm, setShowAddForm] = useState(false);
  const [addForm, setAddForm] = useState<AddFormState>(defaultAddForm);

  function handleAddFormChange(field: keyof AddFormState, value: string) {
    setAddForm((prev) => ({ ...prev, [field]: value }));
  }

  function submitAdd() {
    if (!addForm.userId) {
      toast.error("Veuillez sélectionner un utilisateur.");
      return;
    }

    startTransition(async () => {
      const result = await upsertBarber({
        userId: addForm.userId,
        salonId,
        bio: addForm.bio.trim() || undefined,
        isActive: true,
      });
      if (result.success) {
        toast.success("Coiffeur ajouté.");
        setShowAddForm(false);
        setAddForm(defaultAddForm);
      } else {
        toast.error("Erreur lors de l'ajout.");
      }
    });
  }

  return (
    <div>
      <div className="flex justify-between items-start mb-2">
        <h1
          className="font-serif font-light text-3xl"
          style={{ color: "var(--charcoal)" }}
        >
          Coiffeurs
        </h1>
        {!showAddForm && (
          <button
            onClick={() => setShowAddForm(true)}
            disabled={isPending}
            className="font-sans text-xs tracking-widest uppercase px-5 py-2.5 rounded-sm transition-opacity hover:opacity-90 disabled:opacity-50"
            style={{ background: "var(--charcoal)", color: "#fff" }}
          >
            Ajouter un coiffeur
          </button>
        )}
      </div>
      <div className="gold-rule mb-8" />

      {showAddForm && (
        <div
          className="p-5 mb-6"
          style={{
            background: "var(--card)",
            border: "1px solid var(--border)",
            borderRadius: "2px",
          }}
        >
          <h2
            className="font-serif font-light text-xl mb-4"
            style={{ color: "var(--charcoal)" }}
          >
            Nouveau coiffeur
          </h2>
          <div className="space-y-4 max-w-md">
            <div>
              <label
                htmlFor="userId"
                className="block font-sans text-xs tracking-widest uppercase mb-1"
                style={{ color: "var(--muted-foreground)" }}
              >
                Utilisateur
              </label>
              {nonBarberUsers.length === 0 ? (
                <p
                  className="font-sans text-sm"
                  style={{ color: "var(--muted-foreground)" }}
                >
                  Aucun utilisateur disponible.
                </p>
              ) : (
                <select
                  id="userId"
                  value={addForm.userId}
                  onChange={(e) =>
                    handleAddFormChange("userId", e.target.value)
                  }
                  disabled={isPending}
                  className="w-full font-sans text-sm px-3 py-2"
                  style={inputStyle}
                >
                  <option value="">— Sélectionner un utilisateur —</option>
                  {nonBarberUsers.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.full_name ? `${u.full_name} (${u.email})` : u.email}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div>
              <label
                htmlFor="bio"
                className="block font-sans text-xs tracking-widest uppercase mb-1"
                style={{ color: "var(--muted-foreground)" }}
              >
                Bio
              </label>
              <textarea
                id="bio"
                value={addForm.bio}
                onChange={(e) => handleAddFormChange("bio", e.target.value)}
                disabled={isPending}
                rows={3}
                placeholder="Présentation du coiffeur…"
                className="w-full font-sans text-sm px-3 py-2"
                style={inputStyle}
              />
            </div>

            <div className="flex gap-2">
              <button
                onClick={submitAdd}
                disabled={isPending || nonBarberUsers.length === 0}
                className="font-sans text-xs tracking-widest uppercase px-5 py-2.5 rounded-sm transition-opacity hover:opacity-90 disabled:opacity-50"
                style={{ background: "var(--charcoal)", color: "#fff" }}
              >
                {isPending ? "En cours…" : "Ajouter"}
              </button>
              <button
                onClick={() => {
                  setShowAddForm(false);
                  setAddForm(defaultAddForm);
                }}
                disabled={isPending}
                className="font-sans text-xs tracking-widest uppercase px-5 py-2.5 rounded-sm transition-opacity hover:opacity-80 disabled:opacity-50"
                style={{
                  border: "1px solid var(--border)",
                  color: "var(--foreground)",
                  borderRadius: "2px",
                }}
              >
                Annuler
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="space-y-3">
        {barbers.length === 0 && (
          <p
            className="font-sans text-sm"
            style={{ color: "var(--muted-foreground)" }}
          >
            Aucun coiffeur pour l'instant.
          </p>
        )}
        {barbers.map((b) => (
          <div
            key={b.id}
            className="p-4 flex justify-between items-center"
            style={{
              background: "var(--card)",
              border: "1px solid var(--border)",
              borderRadius: "2px",
            }}
          >
            <div>
              <div
                className="font-sans font-medium text-sm"
                style={{ color: "var(--foreground)" }}
              >
                {b.users?.full_name ?? "—"}
              </div>
              <div
                className="font-sans text-xs mt-0.5"
                style={{ color: "var(--muted-foreground)" }}
              >
                {b.users?.email}
              </div>
              {b.bio && (
                <div
                  className="font-sans text-xs mt-1"
                  style={{ color: "var(--muted-foreground)" }}
                >
                  {b.bio}
                </div>
              )}
            </div>
            <div className="flex items-center gap-3">
              <span
                className="font-sans text-xs px-2 py-1"
                style={
                  b.is_active
                    ? {
                        background: "oklch(0.715 0.098 78 / 0.12)",
                        color: "oklch(0.58 0.098 78)",
                        borderRadius: "2px",
                      }
                    : {
                        background: "var(--muted)",
                        color: "var(--muted-foreground)",
                        borderRadius: "2px",
                      }
                }
              >
                {b.is_active ? "Actif" : "Inactif"}
              </span>
              <Link
                href={`/admin/barbers/${b.id}`}
                className="font-sans text-xs tracking-widest uppercase px-4 py-2 rounded-sm transition-opacity hover:opacity-80"
                style={{
                  border: "1px solid var(--border)",
                  color: "var(--foreground)",
                }}
              >
                Modifier
              </Link>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
