"use client";

import { useTransition, useState } from "react";
import { toast } from "sonner";
import { upsertLoyaltyReward, deleteLoyaltyReward } from "@/actions/admin";
import { Trash2 } from "lucide-react";
import Modal from "./Modal";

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
  const [isPending, startTransition] = useTransition();
  const [editingReward, setEditingReward] = useState<Reward | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [form, setForm] = useState<FormState>(defaultForm);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  function openAdd() {
    setForm(defaultForm);
    setShowAddModal(true);
  }

  function openEdit(reward: Reward) {
    setForm(rewardToForm(reward));
    setEditingReward(reward);
  }

  function handleFormChange(field: keyof FormState, value: string | boolean) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  function submitAdd() {
    const description = form.description.trim();
    const stampsRequired = parseInt(form.stampsRequired, 10);
    if (!description || isNaN(stampsRequired) || stampsRequired < 1) {
      toast.error("Veuillez remplir tous les champs correctement.");
      return;
    }
    startTransition(async () => {
      const result = await upsertLoyaltyReward({
        salonId,
        rewardDescription: description,
        stampsRequired,
        isActive: form.isActive,
      });
      if (result.success) {
        toast.success("Récompense ajoutée.");
        setShowAddModal(false);
        setForm(defaultForm);
      } else {
        toast.error("Erreur lors de l'ajout.");
      }
    });
  }

  function submitEdit() {
    if (!editingReward) return;
    const description = form.description.trim();
    const stampsRequired = parseInt(form.stampsRequired, 10);
    if (!description || isNaN(stampsRequired) || stampsRequired < 1) {
      toast.error("Veuillez remplir tous les champs correctement.");
      return;
    }
    startTransition(async () => {
      const result = await upsertLoyaltyReward({
        id: editingReward.id,
        salonId,
        rewardDescription: description,
        stampsRequired,
        isActive: form.isActive,
      });
      if (result.success) {
        toast.success("Récompense mise à jour.");
        setEditingReward(null);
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
        setConfirmDeleteId(null);
        setEditingReward(null);
      } else {
        toast.error("Erreur lors de la suppression.");
        setConfirmDeleteId(null);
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
      } else {
        toast.error("Erreur lors du changement de statut.");
      }
    });
  }

  return (
    <>
      <div>
        <div className="flex justify-between items-start mb-2">
          <h1
            className="font-serif font-light text-3xl"
            style={{ color: "var(--foreground)" }}
          >
            Récompenses fidélité
          </h1>
          <button
            onClick={openAdd}
            disabled={isPending}
            className="font-sans text-xs tracking-widest uppercase px-5 py-2.5 rounded-sm transition-opacity hover:opacity-90 disabled:opacity-50"
            style={{
              background: "var(--primary)",
              color: "var(--primary-foreground)",
            }}
          >
            Ajouter
          </button>
        </div>
        <div className="gold-rule mb-8" />

        <div className="space-y-3">
          {rewards.length === 0 && (
            <p
              className="font-sans text-sm py-8 text-center"
              style={{ color: "var(--muted-foreground)" }}
            >
              Aucune récompense configurée
            </p>
          )}
          {rewards.map((reward) => (
            <div
              key={reward.id}
              className="p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
              style={cardStyle}
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="flex-shrink-0 font-sans text-xs px-2 py-0.5"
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
                  <div
                    className="font-sans font-medium text-sm truncate"
                    style={{ color: "var(--foreground)" }}
                  >
                    {reward.reward_description}
                  </div>
                </div>
                <div
                  className="font-sans text-xs mt-0.5"
                  style={{ color: "var(--muted-foreground)" }}
                >
                  {reward.stamps_required} tampons requis
                </div>
              </div>
              <div className="flex items-center gap-2 flex-shrink-0">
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
                  onClick={() => openEdit(reward)}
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
                  onClick={() => setConfirmDeleteId(reward.id)}
                  disabled={isPending}
                  className="p-1.5 rounded-sm transition-opacity hover:opacity-80 disabled:opacity-50"
                  style={{
                    border: "1px solid var(--destructive)",
                    color: "var(--destructive)",
                    borderRadius: "2px",
                  }}
                  aria-label="Supprimer"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Add modal */}
      <Modal
        open={showAddModal}
        onClose={() => setShowAddModal(false)}
        title="Nouvelle récompense"
        width="sm"
      >
        <RewardForm
          form={form}
          onChange={handleFormChange}
          onSubmit={submitAdd}
          onCancel={() => setShowAddModal(false)}
          isPending={isPending}
          submitLabel="Ajouter"
          inputStyle={inputStyle}
        />
      </Modal>

      {/* Edit modal */}
      <Modal
        open={editingReward !== null}
        onClose={() => setEditingReward(null)}
        title="Modifier la récompense"
        width="sm"
      >
        <RewardForm
          form={form}
          onChange={handleFormChange}
          onSubmit={submitEdit}
          onCancel={() => setEditingReward(null)}
          isPending={isPending}
          submitLabel="Enregistrer"
          inputStyle={inputStyle}
        />
      </Modal>

      {/* Delete confirmation modal */}
      <Modal
        open={confirmDeleteId !== null}
        onClose={() => setConfirmDeleteId(null)}
        title="Supprimer la récompense"
        width="sm"
      >
        <p
          className="font-sans text-sm mb-6"
          style={{ color: "var(--muted-foreground)" }}
        >
          Cette action est irréversible.
        </p>
        <div className="flex gap-2">
          <button
            onClick={() => handleDelete(confirmDeleteId!)}
            disabled={isPending}
            className="font-sans text-xs tracking-widest uppercase px-5 py-2.5 rounded-sm transition-opacity hover:opacity-90 disabled:opacity-50"
            style={{
              background: "var(--destructive)",
              color: "var(--destructive-foreground)",
            }}
          >
            {isPending ? "En cours…" : "Supprimer"}
          </button>
          <button
            onClick={() => setConfirmDeleteId(null)}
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
      </Modal>
    </>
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
          style={{
            background: "var(--primary)",
            color: "var(--primary-foreground)",
          }}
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
