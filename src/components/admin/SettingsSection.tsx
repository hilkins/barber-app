"use client";

import { useTransition, useState } from "react";
import { toast } from "sonner";
import { upsertSalonSettings } from "@/actions/admin";

type Salon = {
  id: string;
  name: string | null;
  address: string | null;
  phone: string | null;
  cancellation_window_hours: number | null;
};

type Props = {
  salon: Salon;
};

const inputStyle = {
  background: "var(--background)",
  border: "1px solid var(--border)",
  color: "var(--foreground)",
  borderRadius: "2px",
  outline: "none",
} as const;

export default function SettingsSection({ salon }: Props) {
  const [isPending, startTransition] = useTransition();
  const [name, setName] = useState(salon.name ?? "");
  const [address, setAddress] = useState(salon.address ?? "");
  const [phone, setPhone] = useState(salon.phone ?? "");
  const [cancellationWindowHours, setCancellationWindowHours] = useState(
    String(salon.cancellation_window_hours ?? 24),
  );

  function handleSave() {
    const hours = parseInt(cancellationWindowHours, 10);
    if (isNaN(hours) || hours < 0) {
      toast.error("Le délai d'annulation doit être un nombre positif.");
      return;
    }

    startTransition(async () => {
      const result = await upsertSalonSettings({
        id: salon.id,
        name: name.trim() || undefined,
        address: address.trim() || undefined,
        phone: phone.trim() || undefined,
        cancellationWindowHours: hours,
      });
      if (result.success) {
        toast.success("Paramètres enregistrés.");
      } else {
        toast.error("Erreur lors de la sauvegarde.");
      }
    });
  }

  return (
    <div className="max-w-2xl">
      <h1
        className="font-serif font-light text-3xl mb-2"
        style={{ color: "var(--charcoal)" }}
      >
        Paramètres du salon
      </h1>
      <div className="gold-rule mb-8" />

      <div
        className="p-6 space-y-5"
        style={{
          background: "var(--card)",
          border: "1px solid var(--border)",
          borderRadius: "2px",
        }}
      >
        <div>
          <label
            htmlFor="salon-name"
            className="block font-sans text-xs tracking-widest uppercase mb-1"
            style={{ color: "var(--muted-foreground)" }}
          >
            Nom du salon
          </label>
          <input
            id="salon-name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Mon salon"
            disabled={isPending}
            className="w-full font-sans text-sm px-3 py-2"
            style={inputStyle}
          />
        </div>
        <div>
          <label
            htmlFor="salon-address"
            className="block font-sans text-xs tracking-widest uppercase mb-1"
            style={{ color: "var(--muted-foreground)" }}
          >
            Adresse
          </label>
          <input
            id="salon-address"
            type="text"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="1 rue Exemple, Paris"
            disabled={isPending}
            className="w-full font-sans text-sm px-3 py-2"
            style={inputStyle}
          />
        </div>
        <div>
          <label
            htmlFor="salon-phone"
            className="block font-sans text-xs tracking-widest uppercase mb-1"
            style={{ color: "var(--muted-foreground)" }}
          >
            Téléphone
          </label>
          <input
            id="salon-phone"
            type="text"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+33 1 23 45 67 89"
            disabled={isPending}
            className="w-full font-sans text-sm px-3 py-2"
            style={inputStyle}
          />
        </div>
        <div>
          <label
            htmlFor="cancellation-hours"
            className="block font-sans text-xs tracking-widest uppercase mb-1"
            style={{ color: "var(--muted-foreground)" }}
          >
            Délai annulation gratuite (heures)
          </label>
          <input
            id="cancellation-hours"
            type="number"
            min={0}
            value={cancellationWindowHours}
            onChange={(e) => setCancellationWindowHours(e.target.value)}
            placeholder="24"
            disabled={isPending}
            className="w-full font-sans text-sm px-3 py-2"
            style={inputStyle}
          />
        </div>
        <div className="pt-2">
          <button
            onClick={handleSave}
            disabled={isPending}
            className="font-sans text-xs tracking-widest uppercase px-6 py-2.5 rounded-sm transition-opacity hover:opacity-90 disabled:opacity-50"
            style={{ background: "var(--charcoal)", color: "#fff" }}
          >
            {isPending ? "Enregistrement…" : "Enregistrer"}
          </button>
        </div>
      </div>
    </div>
  );
}
