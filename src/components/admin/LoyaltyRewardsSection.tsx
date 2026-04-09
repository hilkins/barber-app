"use client";

import { useTransition, useState } from "react";
import { toast } from "sonner";
import {
  DndContext,
  closestCenter,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
  arrayMove,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  upsertLoyaltyReward,
  deleteLoyaltyReward,
  reorderLoyaltyRewards,
} from "@/actions/admin";
import { Eye, EyeOff, GripVertical, Pencil } from "lucide-react";
import Modal, { AdminCard, CardIconButton, DeleteIconButton } from "./Modal";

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
  const [rewardOrder, setRewardOrder] = useState<string[]>(() =>
    rewards.map((r) => r.id),
  );
  const sensors = useSensors(useSensor(PointerSensor));

  function handleRewardDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = rewardOrder.indexOf(String(active.id));
    const newIndex = rewardOrder.indexOf(String(over.id));
    const next = arrayMove(rewardOrder, oldIndex, newIndex);
    setRewardOrder(next);
    startTransition(async () => {
      await reorderLoyaltyRewards(next);
    });
  }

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

        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={handleRewardDragEnd}
        >
          <SortableContext
            items={rewardOrder}
            strategy={verticalListSortingStrategy}
          >
            <div className="space-y-3">
              {rewards.length === 0 && (
                <p
                  className="font-sans text-sm py-8 text-center"
                  style={{ color: "var(--muted-foreground)" }}
                >
                  Aucune récompense configurée
                </p>
              )}
              {rewardOrder
                .map((id) => rewards.find((r) => r.id === id))
                .filter(Boolean)
                .map((reward) => (
                  <SortableRewardItem key={reward!.id} id={reward!.id}>
                    <AdminCard
                      isActive={reward!.is_active}
                      name={reward!.reward_description}
                      actions={
                        <>
                          <CardIconButton
                            onClick={() => handleToggleActive(reward!)}
                            disabled={isPending}
                            title={reward!.is_active ? "Désactiver" : "Activer"}
                          >
                            {reward!.is_active ? (
                              <EyeOff size={14} />
                            ) : (
                              <Eye size={14} />
                            )}
                          </CardIconButton>
                          <CardIconButton
                            onClick={() => openEdit(reward!)}
                            disabled={isPending}
                            title="Modifier"
                          >
                            <Pencil size={14} />
                          </CardIconButton>
                          <DeleteIconButton
                            onClick={() => setConfirmDeleteId(reward!.id)}
                            disabled={isPending}
                          />
                        </>
                      }
                    >
                      <div
                        className="font-sans text-xs mt-0.5"
                        style={{ color: "var(--muted-foreground)" }}
                      >
                        {reward!.stamps_required} tampons requis
                      </div>
                    </AdminCard>
                  </SortableRewardItem>
                ))}
            </div>
          </SortableContext>
        </DndContext>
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

function SortableRewardItem({
  id,
  children,
}: {
  id: string;
  children: React.ReactNode;
}) {
  const { attributes, listeners, setNodeRef, transform, transition } =
    useSortable({ id });
  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className="flex items-stretch gap-1"
    >
      <button
        {...attributes}
        {...listeners}
        className="flex-shrink-0 flex items-center cursor-grab active:cursor-grabbing touch-none px-1"
        style={{ color: "var(--muted-foreground)" }}
        aria-label="Réordonner"
        tabIndex={-1}
      >
        <GripVertical size={14} />
      </button>
      <div className="flex-1 min-w-0">{children}</div>
    </div>
  );
}
