"use client";

import { useTransition, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { upsertBarber, deleteBarber, setBarberServices } from "@/actions/admin";

type Props = {
  barber: {
    id: string;
    bio: string | null;
    is_active: boolean;
    user_id: string;
    salon_id: string;
    users: { full_name: string | null; email: string } | null;
  };
  allServices: { id: string; name: string }[];
  assignedServiceIds: string[];
};

const inputStyle = {
  background: "var(--background)",
  border: "1px solid var(--border)",
  color: "var(--foreground)",
  borderRadius: "2px",
  outline: "none",
} as const;

export default function BarberEditForm({
  barber,
  allServices,
  assignedServiceIds,
}: Props) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [bio, setBio] = useState(barber.bio ?? "");
  const [isActive, setIsActive] = useState(barber.is_active);
  const [selectedServices, setSelectedServices] = useState<Set<string>>(
    new Set(assignedServiceIds),
  );

  function toggleService(id: string) {
    setSelectedServices((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }

  function handleSave() {
    startTransition(async () => {
      const [profileResult, servicesResult] = await Promise.all([
        upsertBarber({
          id: barber.id,
          userId: barber.user_id,
          salonId: barber.salon_id,
          bio: bio.trim() || undefined,
          isActive,
        }),
        setBarberServices(barber.id, Array.from(selectedServices)),
      ]);
      if (profileResult.success && servicesResult.success) {
        toast.success("Coiffeur mis à jour.");
      } else {
        toast.error("Erreur lors de la mise à jour.");
      }
    });
  }

  function handleDelete() {
    if (!confirm("Supprimer ce coiffeur ? Cette action est irréversible."))
      return;
    startTransition(async () => {
      const result = await deleteBarber(barber.id);
      if (result.success) {
        toast.success("Coiffeur supprimé.");
        router.push("/admin");
      } else {
        toast.error("Erreur lors de la suppression.");
      }
    });
  }

  return (
    <div className="max-w-lg space-y-6">
      <div>
        <div
          className="font-sans font-medium"
          style={{ color: "var(--foreground)" }}
        >
          {barber.users?.full_name ?? "—"}
        </div>
        <div
          className="font-sans text-xs mt-0.5"
          style={{ color: "var(--muted-foreground)" }}
        >
          {barber.users?.email}
        </div>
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
          value={bio}
          onChange={(e) => setBio(e.target.value)}
          disabled={isPending}
          rows={4}
          placeholder="Présentation du coiffeur…"
          className="w-full font-sans text-sm px-3 py-2"
          style={inputStyle}
        />
      </div>

      <label className="flex items-center gap-2 cursor-pointer">
        <input
          id="isActive"
          type="checkbox"
          checked={isActive}
          onChange={(e) => setIsActive(e.target.checked)}
          disabled={isPending}
          className="h-4 w-4"
        />
        <span
          className="font-sans text-xs tracking-widest uppercase"
          style={{ color: "var(--muted-foreground)" }}
        >
          Actif
        </span>
      </label>

      {allServices.length > 0 && (
        <div className="space-y-2">
          <div
            className="font-sans text-xs tracking-widest uppercase"
            style={{ color: "var(--muted-foreground)" }}
          >
            Prestations proposées
          </div>
          <div className="space-y-1.5">
            {allServices.map((s) => (
              <label
                key={s.id}
                className="flex items-center gap-2 cursor-pointer"
              >
                <input
                  type="checkbox"
                  checked={selectedServices.has(s.id)}
                  onChange={() => toggleService(s.id)}
                  disabled={isPending}
                  className="h-4 w-4"
                />
                <span
                  className="font-sans text-sm"
                  style={{ color: "var(--foreground)" }}
                >
                  {s.name}
                </span>
              </label>
            ))}
          </div>
        </div>
      )}

      <div className="flex items-center gap-3 pt-2">
        <button
          onClick={handleSave}
          disabled={isPending}
          className="font-sans text-xs tracking-widest uppercase px-6 py-2.5 rounded-sm transition-opacity hover:opacity-90 disabled:opacity-50"
          style={{
            background: "var(--primary)",
            color: "var(--primary-foreground)",
          }}
        >
          {isPending ? "En cours…" : "Enregistrer"}
        </button>
        <button
          onClick={handleDelete}
          disabled={isPending}
          className="font-sans text-xs tracking-widest uppercase px-5 py-2.5 rounded-sm transition-opacity hover:opacity-80 disabled:opacity-50"
          style={{
            border: "1px solid var(--destructive)",
            color: "var(--destructive)",
          }}
        >
          Supprimer
        </button>
      </div>
    </div>
  );
}
