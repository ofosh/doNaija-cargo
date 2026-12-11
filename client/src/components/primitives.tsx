import { useEffect, useState, type ReactNode } from "react";
import { FiArrowLeft } from "react-icons/fi";
import logoFull from "../assets/logo-full.png";

/** True in a desktop-sized window (≥900px) — the `desk:` breakpoint. */
export function useIsWide(): boolean {
  const query = "(min-width: 900px)";
  const [wide, setWide] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const mql = window.matchMedia(query);
    const onChange = () => setWide(mql.matches);
    mql.addEventListener("change", onChange);
    return () => mql.removeEventListener("change", onChange);
  }, []);
  return wide;
}

export function Spinner({ className = "", color = "#1B4332", size = 20 }: { className?: string; color?: string; size?: number }) {
  return (
    <span
      role="status"
      aria-label="Loading"
      className={`inline-block animate-spin rounded-full border-2 border-t-transparent ${className}`}
      style={{ width: size, height: size, borderColor: color, borderTopColor: "transparent" }}
    />
  );
}

export function LogoFull({ width = 357, height = 164 }: { width?: number; height?: number }) {
  return <img src={logoFull} alt="D.O Naija Cargo" style={{ width, height, objectFit: "cover" }} />;
}

/** The mark only, cropped out of the full logo exactly as the app did. */
export function LogoMark({ width = 97, height = 105 }: { width?: number; height?: number }) {
  return (
    <div style={{ width, height, overflow: "hidden", position: "relative", flexShrink: 0 }}>
      <img
        src={logoFull}
        alt="D.O Naija Cargo"
        style={{
          position: "absolute",
          width: width * 2.3487,
          height: height * 1.0884,
          top: -(height * 0.0442),
          left: 0,
          maxWidth: "none",
          objectFit: "cover",
        }}
      />
    </div>
  );
}

export function Divider({ label }: { label: string }) {
  return (
    <div className="flex items-center gap-3">
      <div className="h-px flex-1 bg-border" />
      <span className="text-footnote font-outfit text-muted">{label}</span>
      <div className="h-px flex-1 bg-border" />
    </div>
  );
}

export function SectionLabel({ label }: { label: string }) {
  return (
    <div className="flex items-center gap-2 border-b-[0.661px] border-[rgba(27,67,50,0.1)] pb-3">
      <div className="size-[6px] rounded-full bg-brand" />
      <span className="font-outfit-bold text-[13px] tracking-[0.26px] text-brand">{label}</span>
    </div>
  );
}

export function FieldLabel({ children, variant = "form" }: { children: ReactNode; variant?: "form" | "brand" }) {
  return variant === "form" ? (
    <span className="font-outfit-bold text-[12px] tracking-[0.48px] text-body">{children}</span>
  ) : (
    <span className="font-outfit-semibold text-[12px] tracking-[0.48px] text-brand">{children}</span>
  );
}

export function BackButton({ onClick, size = 38 }: { onClick: () => void; size?: number }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Go back"
      className="pressable flex shrink-0 items-center justify-center rounded-xl border-[0.661px] border-border-brand bg-[#EEF1EF]"
      style={{ width: size, height: size }}
    >
      <FiArrowLeft size={size > 36 ? 19 : 18} color="#1B4332" />
    </button>
  );
}

export function BackHeader({
  title,
  subtitle,
  onBack,
  right,
}: {
  title: string;
  subtitle?: string;
  onBack: () => void;
  right?: ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <div className="flex items-center gap-3">
        <BackButton onClick={onBack} />
        <div>
          <h1 className="text-title font-outfit-bold text-ink">{title}</h1>
          {subtitle ? <p className="text-footnote font-outfit text-muted">{subtitle}</p> : null}
        </div>
      </div>
      {right}
    </div>
  );
}

export function ErrorText({ children, className = "" }: { children: ReactNode; className?: string }) {
  if (!children) return null;
  return (
    <p role="alert" className={`text-center text-footnote font-outfit-semibold text-danger ${className}`}>
      {children}
    </p>
  );
}

/** Toggle styled like the native Switch (brand track when on). */
export function Switch({
  checked,
  onChange,
  disabled,
  label,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  disabled?: boolean;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative h-[31px] w-[51px] shrink-0 rounded-full transition-colors disabled:opacity-50 ${checked ? "bg-brand" : "bg-[#D1D5DB]"}`}
    >
      <span
        className={`absolute top-[2px] size-[27px] rounded-full bg-white shadow transition-transform ${checked ? "translate-x-[22px]" : "translate-x-[2px]"}`}
      />
    </button>
  );
}

/**
 * Page column: same padding and desktop max widths as ScreenContainer.
 * `wide` is for dashboard-style pages that use more of the window.
 */
export function Screen({ children, wide = false, className = "" }: { children: ReactNode; wide?: boolean; className?: string }) {
  return (
    <div className={`mx-auto w-full px-5 pb-6 pt-2 desk:pt-6 ${wide ? "desk:max-w-[1160px]" : "desk:max-w-[760px]"} ${className}`}>
      {children}
    </div>
  );
}

export function PulsingMarker({ size = 12, color = "#1B4332", ringSize = 34 }: { size?: number; color?: string; ringSize?: number }) {
  return (
    <div className="relative flex items-center justify-center" style={{ width: ringSize, height: ringSize }}>
      <span
        className="absolute animate-pulse-ring rounded-full"
        style={{ width: ringSize, height: ringSize, backgroundColor: color }}
      />
      <span
        className="relative rounded-full border-2 border-white"
        style={{ width: size, height: size, backgroundColor: color }}
      />
    </div>
  );
}
