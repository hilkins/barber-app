import { useEffect, useRef, type ReactNode } from "react";
import { Trash2 } from "lucide-react";

type AdminCardProps = {
  isActive: boolean;
  name: ReactNode;
  actions: ReactNode;
  children?: ReactNode;
  colorDot?: string;
};

export function AdminCard({
  isActive,
  name,
  actions,
  children,
  colorDot,
}: AdminCardProps) {
  return (
    <div
      className="px-4 py-3"
      style={{
        background: "var(--card)",
        border: "1px solid var(--border)",
        borderRadius: "2px",
        opacity: isActive ? 1 : 0.5,
      }}
    >
      <div className="flex items-center gap-2 min-w-0">
        {!isActive && (
          <span
            className="flex-shrink-0 font-sans text-xs px-2 py-0.5"
            style={{
              background: "var(--muted)",
              color: "var(--muted-foreground)",
              borderRadius: "2px",
            }}
          >
            Inactif
          </span>
        )}
        {colorDot && (
          <span
            className="flex-shrink-0 w-2.5 h-2.5 rounded-full"
            style={{ background: colorDot }}
          />
        )}
        <div
          className="font-sans font-medium text-sm truncate flex-1 min-w-0"
          style={{ color: "var(--foreground)" }}
        >
          {name}
        </div>
        <div className="flex items-center gap-1 flex-shrink-0">{actions}</div>
      </div>
      {children}
    </div>
  );
}

export const cardActionButtonClass =
  "font-sans text-xs tracking-widest uppercase px-4 py-1.5 rounded-sm transition-opacity hover:opacity-80 disabled:opacity-50";

type CardIconButtonProps = {
  onClick: () => void;
  disabled?: boolean;
  title: string;
  children: ReactNode;
};

const cardIconButtonClass =
  "inline-flex items-center justify-center px-2 py-1.5 rounded-sm transition-opacity hover:opacity-80 disabled:opacity-50";

export function CardIconButton({
  onClick,
  disabled,
  title,
  children,
}: CardIconButtonProps) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      title={title}
      aria-label={title}
      className={cardIconButtonClass}
      style={{
        border: "1px solid var(--border)",
        color: "var(--foreground)",
      }}
    >
      {children}
    </button>
  );
}

type DeleteIconButtonProps = {
  onClick: () => void;
  disabled?: boolean;
};

export function DeleteIconButton({ onClick, disabled }: DeleteIconButtonProps) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      aria-label="Supprimer"
      title="Supprimer"
      className={cardIconButtonClass}
      style={{
        border: "1px solid var(--destructive)",
        color: "var(--destructive)",
      }}
    >
      <Trash2 size={14} />
    </button>
  );
}

type ModalWidth = "sm" | "md" | "lg";

const WIDTH_MAP: Record<ModalWidth, number> = {
  sm: 384,
  md: 512,
  lg: 640,
};

type Props = {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  width?: ModalWidth;
};

const FOCUSABLE =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export default function Modal({
  open,
  onClose,
  title,
  children,
  width = "md",
}: Props) {
  const panelRef = useRef<HTMLDivElement>(null);
  const titleId = useRef(`modal-title-${Math.random().toString(36).slice(2)}`);

  // Escape key
  useEffect(() => {
    if (!open) return;
    function handleKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [open, onClose]);

  // Focus trap
  useEffect(() => {
    if (!open) return;
    const panel = panelRef.current;
    if (!panel) return;

    // Focus the close button on open
    const focusable = panel.querySelectorAll<HTMLElement>(FOCUSABLE);
    focusable[0]?.focus();

    function handleTab(e: KeyboardEvent) {
      if (e.key !== "Tab") return;
      const els = panel!.querySelectorAll<HTMLElement>(FOCUSABLE);
      if (els.length === 0) {
        e.preventDefault();
        return;
      }
      const first = els[0];
      const last = els[els.length - 1];
      if (e.shiftKey) {
        if (document.activeElement === first) {
          e.preventDefault();
          last.focus();
        }
      } else {
        if (document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    }

    window.addEventListener("keydown", handleTab);
    return () => window.removeEventListener("keydown", handleTab);
  }, [open]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId.current}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 50,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "1rem",
        background: "rgba(0,0,0,0.5)",
      }}
      onClick={onClose}
    >
      <div
        ref={panelRef}
        style={{
          background: "var(--card)",
          border: "1px solid var(--border)",
          borderRadius: "2px",
          width: "100%",
          maxWidth: WIDTH_MAP[width],
          maxHeight: "90vh",
          overflowY: "auto",
          boxShadow: "0 8px 32px rgba(0,0,0,0.18)",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            padding: "1.25rem 1.5rem",
            borderBottom: "1px solid var(--border)",
          }}
        >
          <h2
            id={titleId.current}
            className="font-serif font-light text-xl"
            style={{ color: "var(--foreground)" }}
          >
            {title}
          </h2>
          <button
            onClick={onClose}
            aria-label="Fermer"
            className="font-sans text-sm transition-opacity hover:opacity-60"
            style={{ color: "var(--muted-foreground)" }}
          >
            ✕
          </button>
        </div>
        <div style={{ padding: "1.5rem" }}>{children}</div>
      </div>
    </div>
  );
}
