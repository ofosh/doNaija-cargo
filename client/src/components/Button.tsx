import type { ReactNode } from "react";
import { Spinner } from "./primitives";

type ButtonProps = {
  label: string;
  onClick?: () => void;
  variant?: "primary" | "white" | "dark";
  icon?: ReactNode;
  loading?: boolean;
  disabled?: boolean;
  type?: "button" | "submit";
};

const variantStyles = {
  primary: "bg-brand shadow-md",
  white: "bg-white border border-border",
  dark: "bg-apple",
};

const labelStyles = {
  primary: "text-white font-outfit-extrabold text-[15px] tracking-[1.05px]",
  white: "text-body font-outfit-semibold text-[14px]",
  dark: "text-white font-outfit-semibold text-[14px]",
};

export function Button({ label, onClick, variant = "primary", icon, loading, disabled, type = "button" }: ButtonProps) {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={`pressable flex min-h-[48px] w-full items-center justify-center gap-[10px] rounded-xl py-[13px] ${variantStyles[variant]} ${disabled ? "opacity-50" : ""}`}
    >
      {loading ? (
        <Spinner color={variant === "white" ? "#1B4332" : "#FFFFFF"} />
      ) : (
        <>
          {icon ? <span className="flex">{icon}</span> : null}
          <span className={labelStyles[variant]}>{label}</span>
        </>
      )}
    </button>
  );
}
