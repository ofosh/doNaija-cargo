import { useId, useState, type HTMLAttributes, type ReactNode } from "react";
import { FiEye, FiEyeOff } from "react-icons/fi";

type TextFieldProps = {
  icon?: ReactNode;
  placeholder: string;
  value: string;
  onChange: (text: string) => void;
  type?: "text" | "email" | "tel" | "password" | "search";
  inputMode?: HTMLAttributes<HTMLInputElement>["inputMode"];
  autoComplete?: string;
  autoCapitalize?: "none" | "sentences" | "words" | "characters";
  /** Accessible name when there's no visible <label htmlFor>. */
  ariaLabel?: string;
  id?: string;
  bg?: "surface" | "white";
  onEnter?: () => void;
};

export function TextField({
  icon,
  placeholder,
  value,
  onChange,
  type = "text",
  inputMode,
  autoComplete,
  autoCapitalize = "none",
  ariaLabel,
  id,
  bg = "surface",
  onEnter,
}: TextFieldProps) {
  const [hidden, setHidden] = useState(true);
  const fallbackId = useId();
  const isPassword = type === "password";

  return (
    <div
      className={`flex items-center gap-3 rounded-xl border-[1.322px] border-border-brand px-[15px] py-[13px] focus-within:border-brand ${bg === "white" ? "bg-white" : "bg-surface"}`}
    >
      {icon ? <span className="flex shrink-0 text-body">{icon}</span> : null}
      <input
        id={id ?? fallbackId}
        className="min-w-0 flex-1 bg-transparent text-body font-outfit text-ink outline-none"
        placeholder={placeholder}
        aria-label={ariaLabel ?? placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={onEnter ? (e) => e.key === "Enter" && onEnter() : undefined}
        type={isPassword && !hidden ? "text" : type}
        inputMode={inputMode}
        autoComplete={autoComplete}
        autoCapitalize={autoCapitalize}
        spellCheck={false}
      />
      {isPassword ? (
        <button
          type="button"
          onClick={() => setHidden((h) => !h)}
          aria-label={hidden ? "Show password" : "Hide password"}
          className="flex shrink-0 text-body"
        >
          {hidden ? <FiEyeOff size={18} /> : <FiEye size={18} />}
        </button>
      ) : null}
    </div>
  );
}
