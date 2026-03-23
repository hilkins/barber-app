"use client";

import { useTransition, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { upsertLoyaltyReward, deleteLoyaltyReward } from "@/actions/admin";

type Reward = {
  id: string;
  stamps_required: number;
  reward_description: string;
  is_active: boolean;
};

type Props = {
  salonId: string;
  rewards: Reward[];
};

type FormState = {
  description: string;
  stampsRequired: string;
  isActive: boolean;
};

const defaultForm: FormState = {
  description: "",
  stampsRequired: "",
  isActive: true,
};

const inputStyle = {
  background: "var(--background)",
  border: "1px solid var(--border)",
  color: "var(--foreground)",
  borderRadius: "2px",
  outline: "none",
} as const;

const cardStyle = {
  background: "var(--card)",
  border: "1px solid var(--border)",
  borderRadius: "2px",
} as const;

function rewardToForm(r: Reward): FormState {
  return {
    description: r.reward_description,
    stampsRequired: String(r.stamps_required),
    isActive: r.is_active,
  };
}

export default function LoyaltyRewardsSection({ salonId, rewards }: Props) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);
  const [addForm, setAddForm] = useState<FormState>(defaultForm);
  const [editForms, setEditForms] = useState<Record<string, FormState>>({});

  function startEdit(reward: Reward) {
    setEditingId(reward.id);
    setEditForms((prev) => ({ ...prev, [reward.id]: rewardToForm(reward) }));
  }

  function cancelEdit() {
    setEditingId(null);
  }

  function handleAddFormChange(
    field: keyof FormState,
    value: string | boolean,
  ) {
    setAddForm((prev) => ({ ...prev, [field]: value }));
  }

  function handleEditFormChange(
    id: string,
    field: keyof FormState,
    value: string | boolean,
  ) {
    setEditForms((prev) => ({
      ...prev,
      [id]: { ...prev[id], [field]: value },
    }));
  }

  function submitAdd() {
    const description = addForm.description.trim();
    const stampsRequired = parseInt(addForm.stampsRequired, 10);

    if (!description || isNaN(stampsRequired) || stampsRequired < 1) {
      toast.error("Veuillez remplir tous les champs correctement.");
      return;
    }

    startTransition(async () => {
      const result = await upsertLoyaltyReward({
        salonId,
        rewardDescription: description,
        stampsRequired,
        isActive: addForm.isActive,
      });
      if (result.success) {
        toast.success("Récompense ajoutée.");
        setShowAddForm(false);
        setAddForm(defaultForm);
        router.refresh();
      } else {
        toast.error("Erreur lors de l'ajout.");
      }
    });
  }

  function submitEdit(id: string) {
    const form = editForms[id];
    const description = form.description.trim();
    const stampsRequired = parseInt(form.stampsRequired, 10);

    if (!description || isNaN(stampsRequired) || stampsRequired < 1) {
      toast.error("Veuillez remplir tous les champs correctement.");
      return;
    }

    startTransition(async () => {
      const result = await upsertLoyaltyReward({
        id,
        salonId,
        rewardDescription: description,
        stampsRequired,
        isActive: form.isActive,
      });
      if (result.success) {
        toast.success("Récompense mise à jour.");
        setEditingId(null);
        router.refresh();
      } else {
        toast.error("Erreur lors de la mise à jour.");
      }
    });
  }

  function handleDelete(id: string) {
    startTransition(async () => {
      const result = await deleteLoyaltyReward(id);
      if (result.success) {
        toast.success("Récompense supprimée.");
        router.refresh();
      } else {
        toast.error("Erreur lors de la suppression.");
      }
    });
  }

  function handleToggleActive(reward: Reward) {
    startTransition(async () => {
      const result = await upsertLoyaltyReward({
        id: reward.id,
        salonId,
        rewardDescription: reward.reward_description,
        stampsRequired: reward.stamps_required,
        isActive: !reward.is_active,
      });
      if (result.success) {
        toast.success(
          reward.is_active ? "Récompense désactivée." : "Récompense activée.",
        );
        router.refresh();
      } else {
        toast.error("Erreur lors du changement de statut.");
      }
    });
  }

  return (
    <div className="max-w-2xl">
      <div className="flex justify-between items-start mb-2">
        <h1
          className="font-serif font-light text-3xl"
          style={{ color: "var(--charcoal)" }}
        >
          Récompenses fidélité
        </h1>
        {!showAddForm && !editingId && (
          <button
            onClick={() => {
              setShowAddForm(true);
              setEditingId(null);
            }}
            disabled={isPending}
            className="font-sans text-xs tracking-widest uppercase px-5 py-2.5 rounded-sm transition-opacity hover:opacity-90 disabled:opacity-50"
            style={{ background: "var(--charcoal)", color: "#fff" }}
          >
            Ajouter
          </button>
        )}
      </div>
      <div className="gold-rule mb-8" />

      {showAddForm && (
        <div className="p-5 mb-6" style={cardStyle}>
          <h2
            className="font-serif font-light text-xl mb-4"
            style={{ color: "var(--charcoal)" }}
          >
            Nouvelle récompense
          </h2>
          <RewardForm
            form={addForm}
            onChange={handleAddFormChange}
            onSubmit={submitAdd}
            onCancel={() => {
              setShowAddForm(false);
              setAddForm(defaultForm);
            }}
            isPending={isPending}
            submitLabel="Ajouter"
            inputStyle={inputStyle}
          />
        </div>
      )}

      <div className="space-y-3">
        {rewards.map((reward) =>
          editingId === reward.id ? (
            <div key={reward.id} className="p-5" style={cardStyle}>
              <h2
                className="font-serif font-light text-xl mb-4"
                style={{ color: "var(--charcoal)" }}
              >
                Modifier la récompense
              </h2>
              <RewardForm
                form={editForms[reward.id] ?? rewardToForm(reward)}
                onChange={(field, value) =>
                  handleEditFormChange(reward.id, field, value)
                }
                onSubmit={() => submitEdit(reward.id)}
                onCancel={cancelEdit}
                isPending={isPending}
                submitLabel="Enregistrer"
                inputStyle={inputStyle}
              />
            </div>
          ) : (
            <div
              key={reward.id}
              className="p-4 flex justify-between items-center"
              style={cardStyle}
            >
              <div>
                <div
                  className="font-sans font-medium text-sm"
                  style={{ color: "var(--foreground)" }}
                >
                  {reward.reward_description}
                </div>
                <div
                  className="font-sans text-xs mt-0.5"
                  style={{ color: "var(--muted-foreground)" }}
                >
                  {reward.stamps_required} tampons requis
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span
                  className="font-sans text-xs px-2 py-1"
                  style={
                    reward.is_active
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
                  {reward.is_active ? "Actif" : "Inactif"}
                </span>
                <button
                  onClick={() => startEdit(reward)}
                  disabled={isPending}
                  className="font-sans text-xs tracking-widest uppercase px-4 py-1.5 rounded-sm transition-opacity hover:opacity-80 disabled:opacity-50"
                  style={{
                    border: "1px solid var(--border)",
                    color: "var(--foreground)",
                  }}
                >
                  Modifier
                </button>
                <button
                  onClick={() => handleToggleActive(reward)}
                  disabled={isPending}
                  className="font-sans text-xs tracking-widest uppercase px-4 py-1.5 rounded-sm transition-opacity hover:opacity-80 disabled:opacity-50"
                  style={{
                    border: "1px solid var(--border)",
                    color: "var(--foreground)",
                  }}
                >
                  {reward.is_active ? "Désactiver" : "Activer"}
                </button>
                <button
                  onClick={() => handleDelete(reward.id)}
                  disabled={isPending}
                  className="font-sans text-xs tracking-widest uppercase px-4 py-1.5 rounded-sm transition-opacity hover:opacity-80 disabled:opacity-50"
                  style={{
                    border: "1px solid var(--destructive)",
                    color: "var(--destructive)",
                  }}
                >
                  Supprimer
                </button>
              </div>
            </div>
          ),
        )}
        {rewards.length === 0 && !showAddForm && (
          <p
            className="font-sans text-sm py-8 text-center"
            style={{ color: "var(--muted-foreground)" }}
          >
            Aucune récompense configurée
          </p>
        )}
      </div>
    </div>
  );
}

type RewardFormProps = {
  form: FormState;
  onChange: (field: keyof FormState, value: string | boolean) => void;
  onSubmit: () => void;
  onCancel: () => void;
  isPending: boolean;
  submitLabel: string;
  inputStyle: React.CSSProperties;
};

function RewardForm({
  form,
  onChange,
  onSubmit,
  onCancel,
  isPending,
  submitLabel,
  inputStyle,
}: RewardFormProps) {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label
            htmlFor="rwd-description"
            className="block font-sans text-xs tracking-widest uppercase mb-1"
            style={{ color: "var(--muted-foreground)" }}
          >
            Description
          </label>
          <input
            id="rwd-description"
            type="text"
            value={form.description}
            onChange={(e) => onChange("description", e.target.value)}
            placeholder="Ex: Coupe gratuite"
            disabled={isPending}
            className="w-full font-sans text-sm px-3 py-2"
            style={inputStyle}
          />
        </div>
        <div>
          <label
            htmlFor="rwd-stamps"
            className="block font-sans text-xs tracking-widest uppercase mb-1"
            style={{ color: "var(--muted-foreground)" }}
          >
            Tampons requis
          </label>
          <input
            id="rwd-stamps"
            type="number"
            min={1}
            value={form.stampsRequired}
            onChange={(e) => onChange("stampsRequired", e.target.value)}
            placeholder="10"
            disabled={isPending}
            className="w-full font-sans text-sm px-3 py-2"
            style={inputStyle}
          />
        </div>
      </div>
      <label className="flex items-center gap-2 cursor-pointer">
        <input
          type="checkbox"
          checked={form.isActive}
          onChange={(e) => onChange("isActive", e.target.checked)}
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
      <div className="flex gap-2">
        <button
          onClick={onSubmit}
          disabled={isPending}
          className="font-sans text-xs tracking-widest uppercase px-5 py-2.5 rounded-sm transition-opacity hover:opacity-90 disabled:opacity-50"
          style={{ background: "var(--charcoal)", color: "#fff" }}
        >
          {isPending ? "En cours…" : submitLabel}
        </button>
        <button
          onClick={onCancel}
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
  );
}
