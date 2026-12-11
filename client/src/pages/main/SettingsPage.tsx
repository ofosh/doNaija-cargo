import { useState, type ComponentType, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { FiBell, FiCheck, FiChevronRight, FiDollarSign, FiExternalLink, FiGlobe, FiKey, FiLock, FiMail, FiMessageSquare } from "react-icons/fi";
import { useAuth } from "../../context/AuthContext";
import { useSettings } from "../../context/SettingsContext";
import { errorMessage } from "../../lib/api";
import { CURRENCIES, CURRENCY_CODES } from "../../lib/currency";
import { LANGUAGES } from "../../lib/i18n";
import { BackHeader, Screen, Switch } from "../../components/primitives";
import { TextField } from "../../components/TextField";
import { Button } from "../../components/Button";
import { Sheet, SheetOption } from "../../components/Sheet";

type IconComp = ComponentType<{ size?: number; color?: string }>;

function IconBox({ Icon }: { Icon: IconComp }) {
  return (
    <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-[rgba(27,67,50,0.07)]">
      <Icon size={18} color="#1B4332" />
    </span>
  );
}

function ToggleRow({ Icon, title, desc, value, onChange }: { Icon: IconComp; title: string; desc: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-center gap-3 px-4 py-[13px]">
      <IconBox Icon={Icon} />
      <div className="flex-1">
        <p className="text-headline font-outfit-semibold text-ink">{title}</p>
        <p className="text-footnote font-outfit text-muted">{desc}</p>
      </div>
      <Switch checked={value} onChange={onChange} label={title} />
    </div>
  );
}

function LinkRow({ Icon, title, desc, value, onClick }: { Icon: IconComp; title: string; desc?: string; value?: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="pressable flex w-full items-center gap-3 px-4 py-[13px] text-left">
      <IconBox Icon={Icon} />
      <span className="flex-1">
        <span className="block text-headline font-outfit-semibold text-ink">{title}</span>
        {desc ? <span className="block text-footnote font-outfit text-muted">{desc}</span> : null}
      </span>
      {value ? <span className="text-subhead font-outfit text-muted">{value}</span> : null}
      <FiChevronRight size={18} color="#9CA3AF" />
    </button>
  );
}

function SectionCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-4">
      <h2 className="pb-2 font-outfit-bold text-[12px] tracking-[0.48px] text-brand">{title}</h2>
      <div className="divide-y divide-[rgba(27,67,50,0.07)] overflow-hidden rounded-2xl border-[0.661px] border-[rgba(27,67,50,0.07)] bg-surface">{children}</div>
    </section>
  );
}

/** Notification preferences are device-local for now (same as the original app). */
function useLocalToggle(key: string, initial: boolean) {
  const [value, setValue] = useState(() => {
    const stored = localStorage.getItem(`settings:${key}`);
    return stored === null ? initial : stored === "true";
  });
  return [
    value,
    (next: boolean) => {
      setValue(next);
      localStorage.setItem(`settings:${key}`, String(next));
    },
  ] as const;
}

export function SettingsPage() {
  const navigate = useNavigate();
  const { currency, setCurrency, language, setLanguage, t } = useSettings();
  const { changePassword } = useAuth();
  const [pushEnabled, setPushEnabled] = useLocalToggle("push", true);
  const [emailEnabled, setEmailEnabled] = useLocalToggle("email", true);
  const [smsEnabled, setSmsEnabled] = useLocalToggle("sms", false);

  const [currencyOpen, setCurrencyOpen] = useState(false);
  const [languageOpen, setLanguageOpen] = useState(false);

  const [passwordOpen, setPasswordOpen] = useState(false);
  const [currentPw, setCurrentPw] = useState("");
  const [newPw, setNewPw] = useState("");
  const [confirmPw, setConfirmPw] = useState("");
  const [pwError, setPwError] = useState("");
  const [pwSuccess, setPwSuccess] = useState(false);
  const [pwLoading, setPwLoading] = useState(false);

  const closePasswordModal = () => {
    setPasswordOpen(false);
    setCurrentPw("");
    setNewPw("");
    setConfirmPw("");
    setPwError("");
    setPwSuccess(false);
  };

  const handleChangePassword = async () => {
    if (!currentPw || !newPw || !confirmPw) return setPwError("Please fill in every field.");
    if (newPw.length < 8) return setPwError("New password must be at least 8 characters.");
    if (newPw !== confirmPw) return setPwError("New passwords don't match.");
    setPwError("");
    setPwLoading(true);
    try {
      await changePassword(currentPw, newPw);
      setPwSuccess(true);
    } catch (err) {
      setPwError(errorMessage(err));
    } finally {
      setPwLoading(false);
    }
  };

  return (
    <Screen>
      <BackHeader title={t("settings")} subtitle="App preferences & notifications" onBack={() => navigate(-1)} />

      <SectionCard title="NOTIFICATIONS">
        <ToggleRow Icon={FiBell} title="Push Notifications" desc="Shipment & rider updates" value={pushEnabled} onChange={setPushEnabled} />
        <ToggleRow Icon={FiMail} title="Email Notifications" desc="Receipts & account activity" value={emailEnabled} onChange={setEmailEnabled} />
        <ToggleRow Icon={FiMessageSquare} title="SMS Alerts" desc="Delivery codes & OTPs" value={smsEnabled} onChange={setSmsEnabled} />
      </SectionCard>

      <SectionCard title="SECURITY">
        <LinkRow Icon={FiKey} title="Change Password" desc="Update your account password" onClick={() => setPasswordOpen(true)} />
      </SectionCard>

      <SectionCard title="PREFERENCES">
        <LinkRow Icon={FiDollarSign} title="Currency" value={CURRENCIES[currency].label} onClick={() => setCurrencyOpen(true)} />
        <LinkRow Icon={FiGlobe} title="Language" value={LANGUAGES.find((l) => l.code === language)?.label} onClick={() => setLanguageOpen(true)} />
      </SectionCard>

      <SectionCard title="ABOUT">
        <div className="flex items-center justify-between px-4 py-[13px]">
          <span className="text-headline font-outfit-semibold text-ink">App Version</span>
          <span className="text-subhead font-outfit text-muted">1.4.2</span>
        </div>
        <div className="flex items-center justify-between px-4 py-[13px]">
          <span className="text-headline font-outfit-semibold text-ink">Terms of Service</span>
          <FiExternalLink size={16} color="#9CA3AF" />
        </div>
        <div className="flex items-center justify-between px-4 py-[13px]">
          <span className="text-headline font-outfit-semibold text-ink">Privacy Policy</span>
          <FiExternalLink size={16} color="#9CA3AF" />
        </div>
      </SectionCard>

      <Sheet open={currencyOpen} onClose={() => setCurrencyOpen(false)} label="Select Currency">
        <h2 className="pb-3 text-headline font-outfit-semibold text-ink">Select Currency</h2>
        {CURRENCY_CODES.map((code) => (
          <SheetOption
            key={code}
            label={CURRENCIES[code].label}
            selected={code === currency}
            onClick={() => {
              setCurrency(code);
              setCurrencyOpen(false);
            }}
          />
        ))}
      </Sheet>

      <Sheet open={languageOpen} onClose={() => setLanguageOpen(false)} label="Select Language">
        <h2 className="pb-3 text-headline font-outfit-semibold text-ink">Select Language</h2>
        {LANGUAGES.map((l) => (
          <SheetOption
            key={l.code}
            label={l.label}
            selected={l.code === language}
            onClick={() => {
              setLanguage(l.code);
              setLanguageOpen(false);
            }}
          />
        ))}
      </Sheet>

      <Sheet open={passwordOpen} onClose={closePasswordModal} label="Change Password" className="flex flex-col gap-3">
        {pwSuccess ? (
          <div className="flex flex-col items-center py-2">
            <div className="mb-3 flex size-14 items-center justify-center rounded-full bg-[rgba(27,67,50,0.08)]">
              <FiCheck size={24} color="#1B4332" />
            </div>
            <h2 className="pb-1 font-outfit-extrabold text-[17px] text-ink">Password Updated</h2>
            <p className="pb-5 text-center font-outfit text-[13px] text-muted">Your password has been changed and other devices have been signed out.</p>
            <Button label="Done" onClick={closePasswordModal} />
          </div>
        ) : (
          <>
            <h2 className="font-outfit-extrabold text-[17px] text-ink">Change Password</h2>
            <TextField icon={<FiLock size={18} />} placeholder="Current password" value={currentPw} onChange={setCurrentPw} type="password" autoComplete="current-password" />
            <TextField icon={<FiLock size={18} />} placeholder="New password" value={newPw} onChange={setNewPw} type="password" autoComplete="new-password" />
            <TextField icon={<FiLock size={18} />} placeholder="Confirm new password" value={confirmPw} onChange={setConfirmPw} type="password" autoComplete="new-password" />
            {pwError ? <p className="font-outfit-semibold text-[12.5px] text-danger">{pwError}</p> : null}
            <div className="pt-1">
              <Button label="Update Password" onClick={handleChangePassword} loading={pwLoading} />
            </div>
          </>
        )}
      </Sheet>
    </Screen>
  );
}
