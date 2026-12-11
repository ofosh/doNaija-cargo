import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import { CURRENCIES, type CurrencyCode } from "../lib/currency";
import { LANGUAGES, translate, type LanguageCode, type TranslationKey } from "../lib/i18n";

const CURRENCY_KEY = "settings:currency";
const LANGUAGE_KEY = "settings:language";

type SettingsContextValue = {
  currency: CurrencyCode;
  setCurrency: (code: CurrencyCode) => void;
  language: LanguageCode;
  setLanguage: (code: LanguageCode) => void;
  t: (key: TranslationKey) => string;
};

const SettingsContext = createContext<SettingsContextValue | null>(null);

function readStored<T extends string>(key: string, valid: (v: string) => v is T, fallback: T): T {
  try {
    const v = localStorage.getItem(key);
    return v && valid(v) ? v : fallback;
  } catch {
    return fallback;
  }
}

const isCurrency = (v: string): v is CurrencyCode => v in CURRENCIES;
const isLanguage = (v: string): v is LanguageCode => LANGUAGES.some((l) => l.code === v);

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [currency, setCurrencyState] = useState<CurrencyCode>(() => readStored(CURRENCY_KEY, isCurrency, "NGN"));
  const [language, setLanguageState] = useState<LanguageCode>(() => readStored(LANGUAGE_KEY, isLanguage, "en"));

  const value = useMemo<SettingsContextValue>(
    () => ({
      currency,
      setCurrency: (code) => {
        setCurrencyState(code);
        localStorage.setItem(CURRENCY_KEY, code);
      },
      language,
      setLanguage: (code) => {
        setLanguageState(code);
        localStorage.setItem(LANGUAGE_KEY, code);
      },
      t: (key) => translate(language, key),
    }),
    [currency, language],
  );

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings() {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error("useSettings must be used within SettingsProvider");
  return ctx;
}
