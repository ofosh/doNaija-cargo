import { useEffect, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";

/**
 * The app's modal: a bottom sheet on phones, a centred card on desktop —
 * the same `Modal` + `rounded-t-3xl desk:rounded-3xl` pattern every screen used.
 */
export function Sheet({
  open,
  onClose,
  children,
  label,
  className = "",
}: {
  open: boolean;
  onClose: () => void;
  children: ReactNode;
  /** Accessible dialog name. */
  label: string;
  className?: string;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onCloseRef.current();
    document.addEventListener("keydown", onKey);
    const previouslyFocused = document.activeElement as HTMLElement | null;
    panelRef.current?.focus();
    return () => {
      document.removeEventListener("keydown", onKey);
      previouslyFocused?.focus?.();
    };
  }, [open]);

  if (!open) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex animate-fade-in flex-col justify-end bg-black/50 desk:justify-center desk:p-6"
      onClick={onClose}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        className={`max-h-[90vh] w-full max-w-[480px] animate-sheet-up self-center overflow-y-auto rounded-t-3xl bg-white px-[18px] pb-8 pt-5 outline-none desk:rounded-3xl ${className}`}
      >
        <div className="flex justify-center pb-4">
          <div className="h-1 w-9 rounded-full bg-[#D1D5DB]" />
        </div>
        {children}
      </div>
    </div>,
    document.body,
  );
}

/** A tappable row inside a picker sheet (cargo type, currency, language…). */
export function SheetOption({ label, selected, onClick }: { label: string; selected: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className="flex w-full items-center justify-between border-b-[0.661px] border-[rgba(27,67,50,0.07)] py-[14px] text-left"
    >
      <span className={`font-outfit-semibold text-[14px] ${selected ? "text-brand" : "text-ink"}`}>{label}</span>
      {selected ? <CheckMark /> : null}
    </button>
  );
}

function CheckMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#1B4332" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <polyline points="20 6 9 17 4 12" />
    </svg>
  );
}
